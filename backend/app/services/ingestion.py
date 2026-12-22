import gc
import os
import re
import time
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
import fitz  # PyMuPDF
from google.genai import types
from app.core.config import settings
from app.core.database import get_db_connection
from app.services.foliomind_ai import client, get_candidate_models
from app.services.storage_service import (
    delete_pdf_from_storage,
    resolve_pdf_local_path,
    save_pdf_to_storage,
)

LANGUAGE_NAMES = {
    "en": "English",
    "fr": "French",
    "ar": "Arabic",
}

INDEXING_JOBS: dict[str, dict] = {}
CANCELLED_JOBS: set[str] = set()
JOBS_LOCK = threading.Lock()


def _free_fitz_memory() -> None:
    """Release MuPDF internal caches and Python garbage to stay well below 512 MB RAM."""
    try:
        fitz.TOOLS.store_shrink(100)
    except Exception:
        pass
    gc.collect()


def get_document_pdf_path(document_id: str, user_id: str | None = None) -> str | None:
    """Resolve user-scoped PDF storage path with Supabase cloud fallback and legacy flat fallback."""
    if user_id:
        return resolve_pdf_local_path(str(user_id), document_id)

    legacy_path = os.path.join(settings.UPLOAD_DIR, f"{document_id}.pdf")
    return legacy_path if os.path.exists(legacy_path) else None


def sanitize_text(text: str) -> str:
    """Remove NUL bytes and invalid UTF-8 surrogates common in Arabic PDFs."""
    text = text.replace("\x00", "")
    text = text.encode("utf-8", "ignore").decode("utf-8")
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def chunk_page_text(
    text: str, page_number: int, chunk_size: int = 1200, overlap: int = 200
) -> list[dict]:
    """Split page text into overlapping chunks while preserving exact page metadata."""
    cleaned = sanitize_text(text)
    if not cleaned:
        return []

    chunks = []
    start = 0
    text_len = len(cleaned)

    while start < text_len:
        end = start + chunk_size
        if end < text_len:
            last_space = cleaned.rfind(" ", start, end)
            if last_space > start + (chunk_size // 2):
                end = last_space

        chunk_content = cleaned[start:end].strip()
        if len(chunk_content) > 30:
            chunks.append({
                "page_number": page_number,
                "content": chunk_content,
            })

        start = max(start + 1, end - overlap) if end < text_len else text_len

    return chunks


def get_job_status(document_id: str) -> dict:
    with JOBS_LOCK:
        return INDEXING_JOBS.get(
            document_id,
            {"status": "ready", "percent": 100, "step": "Indexed"},
        )


def cancel_indexing_job(document_id: str) -> None:
    with JOBS_LOCK:
        CANCELLED_JOBS.add(document_id)
        INDEXING_JOBS[document_id] = {
            "status": "cancelled",
            "percent": 0,
            "step": "Cancelled by user",
        }


def is_job_cancelled(document_id: str) -> bool:
    with JOBS_LOCK:
        return document_id in CANCELLED_JOBS


def update_job_status(document_id: str, status: str, percent: int, step: str) -> None:
    with JOBS_LOCK:
        if document_id in CANCELLED_JOBS:
            return
        INDEXING_JOBS[document_id] = {
            "status": status,
            "percent": percent,
            "step": step,
        }


def cleanup_cancelled_document(document_id: str, user_id: str | None = None) -> None:
    """Remove partially or fully indexed document owned by user_id from DB and cloud/local storage."""
    resolved_user_id = user_id
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                if resolved_user_id:
                    cur.execute(
                        "DELETE FROM documents WHERE id = %s::uuid AND user_id = %s::uuid;",
                        (document_id, resolved_user_id),
                    )
                else:
                    cur.execute(
                        "SELECT user_id::text AS user_id FROM documents WHERE id = %s::uuid;",
                        (document_id,),
                    )
                    row = cur.fetchone()
                    if row and row.get("user_id"):
                        resolved_user_id = row["user_id"]
                    cur.execute("DELETE FROM documents WHERE id = %s::uuid;", (document_id,))
            conn.commit()
    except Exception:
        pass

    if resolved_user_id:
        delete_pdf_from_storage(str(resolved_user_id), document_id)
    else:
        legacy_path = os.path.join(settings.UPLOAD_DIR, f"{document_id}.pdf")
        if os.path.exists(legacy_path):
            try:
                os.remove(legacy_path)
            except Exception:
                pass

    with JOBS_LOCK:
        CANCELLED_JOBS.discard(document_id)
        INDEXING_JOBS.pop(document_id, None)


def embed_single_batch(
    batch_index: int, batch_rows: list[tuple[int, str]]
) -> tuple[int, list[tuple[int, list[float]]]]:
    """Embed one batch of (chunk_id, content) pairs with retry backoff."""
    texts = [row[1] for row in batch_rows]
    chunk_ids = [row[0] for row in batch_rows]

    for attempt in range(3):
        try:
            response = client.models.embed_content(
                model="gemini-embedding-001",
                contents=texts,
                config=types.EmbedContentConfig(
                    task_type="RETRIEVAL_DOCUMENT",
                    output_dimensionality=768,
                ),
            )
            vectors = [emb.values for emb in response.embeddings]
            if len(vectors) != len(chunk_ids):
                raise RuntimeError(
                    f"Embedding count mismatch: expected {len(chunk_ids)}, got {len(vectors)}"
                )
            return batch_index, list(zip(chunk_ids, vectors))
        except Exception as e:
            if attempt == 2:
                raise e
            time.sleep(1.5 * (attempt + 1))

    return batch_index, []


def generate_fast_executive_summary(
    title: str, total_pages: int, chunks: list[dict], language: str = "auto"
) -> str:
    """Generate an executive brief rapidly across verified Flash models."""
    target_lang = LANGUAGE_NAMES.get(language, "the primary language of the document")
    citation_example = "[ص: 12]" if language == "ar" else "[p. 12]"

    total = len(chunks)
    if total <= 24:
        selected = chunks
    else:
        head = chunks[:12]
        mid_start = total // 2
        middle = chunks[mid_start : mid_start + 6]
        tail = chunks[-6:]
        selected = head + middle + tail

    sample_text = "\n\n".join(
        [f"[Page {c['page_number']}] {c['content'][:650]}" for c in selected]
    )

    prompt = f"""
    Document Title: {title} (Total Pages: {total_pages})
    Analyze the structural excerpts below and generate an executive report in {target_lang} containing:
    1. **Core Thesis & Scope**: A concise synthesis of the document's subject and methodology.
    2. **Structural Outline & Key Sections**: Major topics and chapters identified with page references.
    3. **Top 5 Key Takeaways**: Core insights with exact page citations formatted as {citation_example}.

    Document Excerpts:
    {sample_text}
    """

    last_err: Exception | None = None
    for model_name in get_candidate_models():
        def _gen(m_name: str):
            res = client.models.generate_content(
                model=m_name,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.2),
            )
            return res.text

        pool = ThreadPoolExecutor(max_workers=1)
        try:
            text = pool.submit(_gen, model_name).result(timeout=25.0)
            pool.shutdown(wait=False)
            if text:
                return text
        except Exception as e:
            pool.shutdown(wait=False, cancel_futures=True)
            last_err = e
            continue

    raise last_err or RuntimeError("Unable to generate summary across available models.")


def _ocr_page_image(page_num: int, img_bytes: bytes, mime_type: str) -> tuple[int, str]:
    """Extract verbatim text from a rendered page image via Gemini Vision."""
    prompt = (
        "Extract all readable text from this scanned book page accurately and verbatim. "
        "Preserve natural reading order, headings, and paragraphs. "
        "Do not add any commentary or markdown fences. "
        "If the page is completely blank with no text, reply with exactly: EMPTY_PAGE"
    )

    for model_name in get_candidate_models()[:2]:
        try:
            res = client.models.generate_content(
                model=model_name,
                contents=[
                    types.Part.from_bytes(data=img_bytes, mime_type=mime_type),
                    prompt,
                ],
                config=types.GenerateContentConfig(temperature=0.0),
            )
            extracted = (res.text or "").strip()
            if not extracted or "EMPTY_PAGE" in extracted:
                return page_num, ""
            return page_num, extracted
        except Exception:
            continue

    return page_num, ""


def run_background_vectorization(
    document_id: str,
    user_id: str,
    title: str,
    total_pages: int,
    chunks: list[dict],
    language: str,
    start_pct: int = 15,
) -> None:
    """Windowed low-RAM vectorization for 2,000+ page documents + executive summary."""
    try:
        if is_job_cancelled(document_id):
            cleanup_cancelled_document(document_id, user_id)
            return

        update_job_status(document_id, "indexing", start_pct, "Preparing vector windows...")

        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT COUNT(*) AS cnt FROM document_chunks WHERE document_id = %s::uuid AND embedding IS NULL;",
                    (document_id,),
                )
                total_rows = int(cur.fetchone()["cnt"])

        if total_rows == 0:
            update_job_status(document_id, "error", 0, "No indexable text found in document.")
            return

        vec_start = start_pct + 5
        vec_span = max(10, 88 - vec_start)
        processed_rows = 0
        window_size = 160
        sub_batch_size = 40

        update_job_status(
            document_id,
            "indexing",
            vec_start,
            f"Vectorizing {total_rows} chunks...",
        )

        while True:
            if is_job_cancelled(document_id):
                cleanup_cancelled_document(document_id, user_id)
                return

            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT id, content
                        FROM document_chunks
                        WHERE document_id = %s::uuid AND embedding IS NULL
                        ORDER BY id ASC
                        LIMIT %s;
                        """,
                        (document_id, window_size),
                    )
                    window_rows = [(r["id"], r["content"]) for r in cur.fetchall()]

            if not window_rows:
                break

            sub_batches = [
                (idx, window_rows[i : i + sub_batch_size])
                for idx, i in enumerate(range(0, len(window_rows), sub_batch_size))
            ]

            with ThreadPoolExecutor(max_workers=2) as executor:
                futures = {
                    executor.submit(embed_single_batch, b_idx, b_rows): b_idx
                    for b_idx, b_rows in sub_batches
                }

                for future in as_completed(futures):
                    if is_job_cancelled(document_id):
                        executor.shutdown(wait=False, cancel_futures=True)
                        cleanup_cancelled_document(document_id, user_id)
                        return

                    _, id_vector_pairs = future.result()
                    if not id_vector_pairs:
                        raise RuntimeError("Embedding batch returned empty results.")

                    chunk_ids = [int(cid) for cid, _ in id_vector_pairs]
                    vec_literals = [f"[{','.join(map(str, vec))}]" for _, vec in id_vector_pairs]

                    with get_db_connection() as conn:
                        with conn.cursor() as cur:
                            cur.execute(
                                """
                                UPDATE document_chunks AS dc
                                SET embedding = tv.emb::vector(768)
                                FROM unnest(%s::bigint[], %s::text[]) AS tv(id, emb)
                                WHERE dc.id = tv.id AND dc.document_id = %s::uuid;
                                """,
                                (chunk_ids, vec_literals, document_id),
                            )
                            updated_count = cur.rowcount or 0
                        conn.commit()

                    if updated_count == 0:
                        raise RuntimeError("No document chunk rows were updated with embeddings.")

                    processed_rows += len(id_vector_pairs)
                    id_vector_pairs.clear()
                    gc.collect()

                    pct = vec_start + int((min(processed_rows, total_rows) / max(1, total_rows)) * vec_span)
                    update_job_status(
                        document_id,
                        "indexing",
                        pct,
                        f"Vectorizing ({min(processed_rows, total_rows)}/{total_rows} chunks)...",
                    )

            window_rows.clear()
            _free_fitz_memory()

        if is_job_cancelled(document_id):
            cleanup_cancelled_document(document_id, user_id)
            return

        update_job_status(document_id, "indexing", 92, "Generating executive summary...")
        try:
            summary = generate_fast_executive_summary(title, total_pages, chunks, language)
            final_step = "Fully indexed"
        except Exception:
            summary = (
                "Document vectors are indexed and ready for chat. "
                "Executive summary could not be generated automatically; click Regenerate Summary to retry."
            )
            final_step = "Indexed (summary pending)"

        if is_job_cancelled(document_id):
            cleanup_cancelled_document(document_id, user_id)
            return

        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE documents SET summary = %s WHERE id = %s::uuid AND user_id = %s::uuid;",
                    (summary, document_id, user_id),
                )
            conn.commit()

        update_job_status(document_id, "ready", 100, final_step)

    except Exception as e:
        if is_job_cancelled(document_id):
            cleanup_cancelled_document(document_id, user_id)
        else:
            update_job_status(document_id, "error", 0, f"Indexing error: {str(e)}")
    finally:
        _free_fitz_memory()


def run_background_ocr_and_vectorization(
    document_id: str,
    user_id: str,
    pdf_path: str,
    title: str,
    total_pages: int,
    language: str,
) -> None:
    """Low-memory Vision OCR pipeline for scanned image-only PDFs."""
    summary_head_chunks: list[dict] = []
    summary_tail_chunks: list[dict] = []
    total_extracted_chunks = 0
    batch_pages = 4
    ocr_limit = min(total_pages, settings.MAX_OCR_PAGES)

    try:
        doc = fitz.open(pdf_path)
        try:
            for start_idx in range(0, ocr_limit, batch_pages):
                if is_job_cancelled(document_id):
                    cleanup_cancelled_document(document_id, user_id)
                    return

                end_idx = min(start_idx + batch_pages, ocr_limit)
                rendered_batch: list[tuple[int, bytes, str]] = []

                for p_idx in range(start_idx, end_idx):
                    pix = doc[p_idx].get_pixmap(dpi=115)
                    try:
                        img_bytes = pix.tobytes("jpeg")
                        mime_type = "image/jpeg"
                    except Exception:
                        img_bytes = pix.tobytes("png")
                        mime_type = "image/png"
                    pix = None
                    rendered_batch.append((p_idx + 1, img_bytes, mime_type))

                page_texts: dict[int, str] = {}
                with ThreadPoolExecutor(max_workers=2) as pool:
                    futures = [
                        pool.submit(_ocr_page_image, p_num, b_data, m_type)
                        for p_num, b_data, m_type in rendered_batch
                    ]
                    for fut in as_completed(futures):
                        p_num, text = fut.result()
                        if text:
                            page_texts[p_num] = text

                rendered_batch.clear()

                batch_chunks: list[dict] = []
                for p_num in sorted(page_texts.keys()):
                    batch_chunks.extend(chunk_page_text(page_texts[p_num], p_num))

                if batch_chunks:
                    total_extracted_chunks += len(batch_chunks)
                    if len(summary_head_chunks) < 15:
                        needed = 15 - len(summary_head_chunks)
                        summary_head_chunks.extend(batch_chunks[:needed])
                    summary_tail_chunks = (summary_tail_chunks + batch_chunks)[-15:]

                    with get_db_connection() as conn:
                        with conn.cursor() as cur:
                            with cur.copy(
                                "COPY document_chunks (document_id, page_number, content) FROM STDIN"
                            ) as copy:
                                for chunk in batch_chunks:
                                    copy.write_row((
                                        document_id,
                                        chunk["page_number"],
                                        chunk["content"],
                                    ))
                        conn.commit()

                batch_chunks.clear()
                page_texts.clear()
                _free_fitz_memory()

                pct = 5 + int((end_idx / max(1, ocr_limit)) * 45)
                update_job_status(
                    document_id,
                    "indexing",
                    pct,
                    f"Vision OCR ({end_idx}/{ocr_limit} pages)...",
                )
        finally:
            doc.close()
            _free_fitz_memory()

        if total_extracted_chunks == 0:
            update_job_status(
                document_id,
                "error",
                0,
                "Could not extract readable text from scanned images.",
            )
            return

        summary_sample = summary_head_chunks + summary_tail_chunks
        run_background_vectorization(
            document_id, user_id, title, total_pages, summary_sample, language, start_pct=52
        )

    except Exception as e:
        if is_job_cancelled(document_id):
            cleanup_cancelled_document(document_id, user_id)
        else:
            update_job_status(document_id, "error", 0, f"OCR error: {str(e)}")
    finally:
        _free_fitz_memory()


def ingest_pdf_fast(
    temp_file_path: str,
    original_title: str,
    user_id: str,
    language: str = "auto",
) -> dict:
    """
    Streaming 50-page ingestion + multi-part Supabase cloud storage so 2,000+
    page books index reliably inside a 512 MB RAM container.
    """
    doc_probe = fitz.open(temp_file_path)
    total_pages = len(doc_probe)
    doc_probe.close()
    _free_fitz_memory()
    if total_pages == 0:
        raise ValueError("PDF file contains no pages.")

    placeholder_summary = (
        "Executive summary is being synthesized in the background while you explore the document..."
    )

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO documents (user_id, title, total_pages, summary)
                VALUES (%s::uuid, %s, %s, %s)
                RETURNING id, title, total_pages, summary, created_at;
                """,
                (user_id, original_title, total_pages, placeholder_summary),
            )
            doc_record = cur.fetchone()
            document_id = str(doc_record["id"])
        conn.commit()

    try:
        final_pdf_path = save_pdf_to_storage(temp_file_path, user_id, document_id)
    except Exception:
        cleanup_cancelled_document(document_id, user_id)
        raise
    finally:
        if os.path.exists(temp_file_path):
            try:
                os.remove(temp_file_path)
            except OSError:
                pass

    # Stream text extraction & DB COPY in 50-page windows to keep RAM flat
    total_chunks_inserted = 0
    head_chunks: list[dict] = []
    tail_chunks: list[dict] = []
    page_window = 50

    doc = fitz.open(final_pdf_path)
    try:
        for start_idx in range(0, total_pages, page_window):
            end_idx = min(start_idx + page_window, total_pages)
            window_chunks: list[dict] = []
            for page_idx in range(start_idx, end_idx):
                page_text = doc[page_idx].get_text("text")
                window_chunks.extend(chunk_page_text(page_text, page_idx + 1))

            if window_chunks:
                total_chunks_inserted += len(window_chunks)
                if len(head_chunks) < 15:
                    needed = 15 - len(head_chunks)
                    head_chunks.extend(window_chunks[:needed])
                tail_chunks = (tail_chunks + window_chunks)[-15:]

                with get_db_connection() as conn:
                    with conn.cursor() as cur:
                        with cur.copy(
                            "COPY document_chunks (document_id, page_number, content) FROM STDIN"
                        ) as copy:
                            for chunk in window_chunks:
                                copy.write_row((
                                    doc_record["id"],
                                    chunk["page_number"],
                                    chunk["content"],
                                ))
                    conn.commit()

            window_chunks.clear()
            _free_fitz_memory()
    finally:
        doc.close()
        _free_fitz_memory()

    is_scanned_pdf = total_chunks_inserted == 0

    if is_scanned_pdf:
        ocr_summary = (
            "Vision OCR is extracting text from this scanned PDF and synthesizing the executive summary in the background..."
        )
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE documents SET summary = %s WHERE id = %s::uuid;",
                    (ocr_summary, document_id),
                )
            conn.commit()
        doc_record["summary"] = ocr_summary

        update_job_status(
            document_id, "indexing", 5, f"Starting Vision OCR (0/{min(total_pages, settings.MAX_OCR_PAGES)} pages)..."
        )
        worker = threading.Thread(
            target=run_background_ocr_and_vectorization,
            args=(document_id, user_id, final_pdf_path, original_title, total_pages, language),
            daemon=True,
        )
        worker.start()
    else:
        summary_sample = head_chunks + tail_chunks
        update_job_status(document_id, "indexing", 10, "Starting vectorization...")
        worker = threading.Thread(
            target=run_background_vectorization,
            args=(document_id, user_id, original_title, total_pages, summary_sample, language, 15),
            daemon=True,
        )
        worker.start()

    return {
        "id": document_id,
        "title": doc_record["title"],
        "total_pages": doc_record["total_pages"],
        "chunks_indexed": total_chunks_inserted,
        "summary": doc_record["summary"],
        "created_at": doc_record["created_at"].isoformat(),
        "job": get_job_status(document_id),
    }