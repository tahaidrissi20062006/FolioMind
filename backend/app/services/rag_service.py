import json
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Generator
import fitz  # PyMuPDF
from google import genai
from google.genai import types
from app.core.config import settings
from app.core.database import get_db_connection

client = genai.Client(
    api_key=settings.GEMINI_API_KEY,
    http_options=types.HttpOptions(api_version="v1beta"),
)

PRIORITY_MODELS = [
    "gemini-flash-lite-latest",
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
]

EXCLUDED_KEYWORDS = (
    "embedding",
    "imagen",
    "veo",
    "tts",
    "audio",
    "robotics",
    "computer-use",
    "deep-research",
    "aqa",
)

_CACHED_MODELS: list[str] | None = None
_EMBEDDING_CACHE: dict[str, list[float]] = {}

ARABIC_ORDINALS = {
    "الاولى": 1, "الأولى": 1, "الاول": 1, "الأول": 1,
    "الثانية": 2, "الثاني": 2,
    "الثالثة": 3, "الثالث": 3,
    "الرابعة": 4, "الرابع": 4,
    "الخامسة": 5, "الخامس": 5,
    "السادسة": 6, "السادس": 6,
    "السابعة": 7, "السابع": 7,
    "الثامنة": 8, "الثامن": 8,
    "التاسعة": 9, "التاسع": 9,
    "العاشرة": 10, "العاشر": 10,
    "الحادية عشرة": 11, "الحادي عشر": 11,
    "الثانية عشرة": 12, "الثاني عشر": 12,
    "الثالثة عشرة": 13, "الثالث عشر": 13,
    "الرابعة عشرة": 14, "الرابع عشر": 14,
    "الخامسة عشرة": 15, "الخامس عشر": 15,
    "العشرون": 20, "العشرين": 20,
    "الثلاثون": 30, "الثلاثين": 30,
    "الاربعون": 40, "الأربعون": 40, "الاربعين": 40, "الأربعين": 40,
    "الخمسون": 50, "الخمسين": 50,
}

LANGUAGE_INSTRUCTIONS = {
    "en": "Respond strictly in English and format all page citations as [p. 42].",
    "fr": "Respond strictly in French and format all page citations as [p. 42].",
    "ar": "Respond strictly in Arabic and format all page citations as [ص: 42].",
    "auto": "Respond in the exact same language as the user's question. Use [ص: 42] for Arabic and [p. 42] for English/French.",
}

BASE_SYSTEM_PROMPT = """
You are "FolioMind", an interactive, high-precision academic and research AI assistant (comparable in clarity, depth, and conversational flow to Claude and Gemini).

Core Behavioral & Grounding Rules:
1. Grounding & Citations: Base factual claims about the document on the "Retrieved Document Excerpts" below and append exact page citations ([p. 42] or [ص: 42]) after every claim, argument, or quote. Always place each page number in its own separate bracket (e.g., [p. 1] [p. 2], never group them like [p. 1, p. 2]).
2. Conversational Intelligence: Be helpful, analytical, and interactive. When the user asks you to summarize, explain simply, create a quiz, compare concepts, or structure study notes from the document, fulfill the request thoroughly using clean Markdown (headings, bullet points, numbered lists, code blocks, and bold highlights).
3. Honesty: Never fabricate facts or quotes not present in the document. If specific details are missing from the retrieved excerpts, state that clearly while still helping with what is available.
4. Dynamic Follow-ups: At the very end of your response, on a new line, append exactly this tag followed by a valid JSON array of 3 concise, insightful follow-up questions in the same language as your response:
<<<FOLLOWUPS>>>["Question 1?", "Question 2?", "Question 3?"]
"""


def _normalize_digits(text: str) -> str:
    """Convert Eastern Arabic numerals (٠-٩) to Western digits (0-9)."""
    trans = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
    return text.translate(trans)


def extract_requested_pages(question: str) -> list[int]:
    """Detect explicit page numbers or Arabic ordinal page names in the user's query."""
    norm = _normalize_digits(question)
    pages: set[int] = set()

    # Match ranges like: صفحات 10-15 or pages 10 to 15
    for m in re.finditer(
        r"(?:صفح(?:ة|ات)|ص|pages?|pp?\.?)\s*:?\s*(\d{1,4})\s*(?:-|–|إلى|الى|to)\s*(\d{1,4})",
        norm,
        flags=re.IGNORECASE,
    ):
        start_p, end_p = int(m.group(1)), int(m.group(2))
        if 1 <= start_p <= end_p and (end_p - start_p) <= 10:
            pages.update(range(start_p, end_p + 1))

    # Match single page numbers like: صفحة 10, الصفحة 10, ص: 10, page 10, p. 10
    for m in re.finditer(
        r"(?:الصفحة|صفحة|ص|page|p\.)\s*:?\s*(\d{1,4})\b",
        norm,
        flags=re.IGNORECASE,
    ):
        p = int(m.group(1))
        if p >= 1:
            pages.add(p)

    # Match Arabic ordinal words like: الصفحة العاشرة, الصفحة الأولى
    if re.search(r"(?:الصفحة|صفحة)", norm):
        for word, num in ARABIC_ORDINALS.items():
            if word in norm:
                pages.add(num)

    return sorted(pages)


def is_broad_document_query(question: str) -> bool:
    """Detect requests spanning the entire document (quizzes, full summaries, chapter lists)."""
    q = question.lower()
    broad_keywords = (
        "اختبار", "أسئلة", "اسئلة", "quiz", "test my",
        "محتوى هذا المستند", "محتوى المستند", "محتوى الكتاب",
        "فهرس", "الأبواب", "الابواب", "الفصول", "chapters",
        "لخص الكتاب", "ملخص شامل", "أهم أفكار", "core thesis",
    )
    return any(kw in q for kw in broad_keywords)


def save_chat_message(
    document_id: str,
    role: str,
    text: str,
    sources: list | None = None,
    followups: list | None = None,
    model_used: str | None = None,
    response_time: str | None = None,
) -> None:
    """Persist a single chat turn in PostgreSQL."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO chat_messages (
                    document_id, role, text, sources, followups, model_used, response_time
                )
                VALUES (%s::uuid, %s, %s, %s::jsonb, %s::jsonb, %s, %s);
                """,
                (
                    document_id,
                    role,
                    text,
                    json.dumps(sources or [], ensure_ascii=False),
                    json.dumps(followups or [], ensure_ascii=False),
                    model_used,
                    response_time,
                ),
            )
        conn.commit()


def truncate_chat_history(document_id: str, keep_count: int) -> None:
    """Delete messages beyond keep_count when retrying an earlier prompt."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                DELETE FROM chat_messages
                WHERE id IN (
                    SELECT id FROM chat_messages
                    WHERE document_id = %s::uuid
                    ORDER BY id ASC
                    OFFSET %s
                );
                """,
                (document_id, max(0, keep_count)),
            )
        conn.commit()


def get_chat_history(document_id: str) -> list[dict]:
    """Fetch full ordered chat history for a document."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    role,
                    text,
                    sources,
                    followups,
                    model_used AS "modelUsed",
                    response_time AS "responseTime"
                FROM chat_messages
                WHERE document_id = %s::uuid
                ORDER BY id ASC;
                """,
                (document_id,),
            )
            return cur.fetchall()


def clear_chat_history(document_id: str) -> None:
    """Delete all saved chat messages for a document."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM chat_messages WHERE document_id = %s::uuid;",
                (document_id,),
            )
        conn.commit()


def get_candidate_models() -> list[str]:
    """Discover active Flash models verified on the current API key."""
    global _CACHED_MODELS
    if _CACHED_MODELS is not None:
        return _CACHED_MODELS

    def _fetch_models() -> list[str]:
        found: list[str] = []
        for m in client.models.list():
            raw_name = getattr(m, "name", "") or ""
            short_name = raw_name.replace("models/", "")
            lower_name = short_name.lower()

            if any(bad in lower_name for bad in EXCLUDED_KEYWORDS):
                continue

            methods = (
                getattr(m, "supported_actions", None)
                or getattr(m, "supported_generation_methods", None)
                or []
            )
            if methods and "generateContent" not in methods:
                continue

            if "flash" in lower_name:
                found.append(short_name)
        return found

    discovered: list[str] = []
    pool = ThreadPoolExecutor(max_workers=1)
    try:
        discovered = pool.submit(_fetch_models).result(timeout=5.0)
        pool.shutdown(wait=False)
    except Exception:
        pool.shutdown(wait=False, cancel_futures=True)
        discovered = []

    if discovered:
        ordered = [m for m in PRIORITY_MODELS if m in discovered]
        for m in discovered:
            if m not in ordered:
                ordered.append(m)
        _CACHED_MODELS = ordered
    else:
        _CACHED_MODELS = list(PRIORITY_MODELS)

    return _CACHED_MODELS


def _ocr_single_page_on_demand(document_id: str, page_number: int) -> list[dict]:
    """Extract and store text for a specific PDF page on demand if missing from DB."""
    pdf_path = os.path.join(settings.UPLOAD_DIR, f"{document_id}.pdf")
    if not os.path.exists(pdf_path):
        return []

    try:
        doc = fitz.open(pdf_path)
        if page_number < 1 or page_number > len(doc):
            doc.close()
            return []

        page = doc[page_number - 1]
        extracted_text = page.get_text("text").strip()

        if not extracted_text:
            pix = page.get_pixmap(dpi=150)
            img_bytes = pix.tobytes("jpeg")
            prompt = (
                "Extract all readable text from this scanned book page accurately and verbatim. "
                "Preserve natural reading order, headings, and paragraphs. "
                "Do not add any commentary or markdown fences."
            )
            for model_name in get_candidate_models()[:2]:
                try:
                    res = client.models.generate_content(
                        model=model_name,
                        contents=[
                            types.Part.from_bytes(data=img_bytes, mime_type="image/jpeg"),
                            prompt,
                        ],
                        config=types.GenerateContentConfig(temperature=0.0),
                    )
                    if res.text and res.text.strip():
                        extracted_text = res.text.strip()
                        break
                except Exception:
                    continue
        doc.close()

        if not extracted_text:
            return []

        cleaned = re.sub(r"\s+", " ", extracted_text.replace("\x00", "")).strip()
        inserted: list[dict] = []
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO document_chunks (document_id, page_number, content)
                    VALUES (%s::uuid, %s, %s)
                    RETURNING id, page_number, section_title, content, 1.0::FLOAT AS score;
                    """,
                    (document_id, page_number, cleaned),
                )
                row = cur.fetchone()
                if row:
                    inserted.append(row)
            conn.commit()
        return inserted
    except Exception:
        return []


def _embed_query_fast(question: str) -> list[float] | None:
    """Generate or fetch cached query embedding with a strict 8s timeout."""
    cache_key = question.strip().lower()
    if cache_key in _EMBEDDING_CACHE:
        return _EMBEDDING_CACHE[cache_key]

    def _call_embed():
        res = client.models.embed_content(
            model="gemini-embedding-001",
            contents=question,
            config=types.EmbedContentConfig(
                task_type="RETRIEVAL_QUERY",
                output_dimensionality=768,
            ),
        )
        return res.embeddings[0].values

    pool = ThreadPoolExecutor(max_workers=1)
    try:
        vec = pool.submit(_call_embed).result(timeout=8.0)
        pool.shutdown(wait=False)
        if len(_EMBEDDING_CACHE) > 256:
            _EMBEDDING_CACHE.clear()
        _EMBEDDING_CACHE[cache_key] = vec
        return vec
    except Exception:
        pool.shutdown(wait=False, cancel_futures=True)
        return None


def retrieve_hybrid_context(document_id: str, question: str, match_count: int = 6) -> list[dict]:
    """Execute page-aware retrieval, stratified sampling, or RRF hybrid search."""
    requested_pages = extract_requested_pages(question)

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            # 1. Direct lookup if the user explicitly requested specific page numbers
            if requested_pages:
                cur.execute(
                    """
                    SELECT id, page_number, section_title, content, 1.0::FLOAT AS score
                    FROM document_chunks
                    WHERE document_id = %s::uuid AND page_number = ANY(%s)
                    ORDER BY page_number ASC, id ASC;
                    """,
                    (document_id, requested_pages),
                )
                page_rows = cur.fetchall()

                found_pages = {r["page_number"] for r in page_rows}
                for p in requested_pages:
                    if p not in found_pages:
                        page_rows.extend(_ocr_single_page_on_demand(document_id, p))

                if page_rows:
                    page_rows.sort(key=lambda r: (r["page_number"], r["id"]))
                    return page_rows[:10]

            # 2. Stratified sampling across the entire book for broad quiz/summary prompts
            if is_broad_document_query(question):
                cur.execute(
                    """
                    WITH ranked AS (
                        SELECT
                            id,
                            page_number,
                            section_title,
                            content,
                            ROW_NUMBER() OVER (ORDER BY page_number ASC, id ASC) AS rn,
                            COUNT(*) OVER () AS total_cnt
                        FROM document_chunks
                        WHERE document_id = %s::uuid
                    )
                    SELECT id, page_number, section_title, content, 0.85::FLOAT AS score
                    FROM ranked
                    WHERE total_cnt <= 8
                       OR rn IN (
                           1,
                           GREATEST(1, total_cnt / 7),
                           GREATEST(1, (total_cnt * 2) / 7),
                           GREATEST(1, (total_cnt * 3) / 7),
                           GREATEST(1, (total_cnt * 4) / 7),
                           GREATEST(1, (total_cnt * 5) / 7),
                           GREATEST(1, (total_cnt * 6) / 7),
                           total_cnt
                       )
                    ORDER BY page_number ASC, id ASC
                    LIMIT 8;
                    """,
                    (document_id,),
                )
                stratified = cur.fetchall()
                if stratified:
                    return stratified

            # 3. Standard Hybrid RRF (Semantic Vector + GIN Keyword Search)
            query_vector = _embed_query_fast(question)
            candidate_limit = match_count * 2

            if query_vector is not None:
                vector_str = f"[{','.join(map(str, query_vector))}]"
                cur.execute(
                    """
                    WITH semantic_search AS (
                        SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> %s::vector) AS rank
                        FROM document_chunks
                        WHERE document_id = %s::uuid AND embedding IS NOT NULL
                        ORDER BY embedding <=> %s::vector
                        LIMIT %s
                    ),
                    keyword_search AS (
                        SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(fts, plainto_tsquery('simple', %s)) DESC) AS rank
                        FROM document_chunks
                        WHERE document_id = %s::uuid AND fts @@ plainto_tsquery('simple', %s)
                        ORDER BY ts_rank_cd(fts, plainto_tsquery('simple', %s)) DESC
                        LIMIT %s
                    )
                    SELECT
                        c.id,
                        c.page_number,
                        c.section_title,
                        c.content,
                        (COALESCE(1.0 / (60 + s.rank), 0.0) + COALESCE(1.0 / (60 + k.rank), 0.0))::FLOAT AS score
                    FROM document_chunks c
                    LEFT JOIN semantic_search s ON c.id = s.id
                    LEFT JOIN keyword_search k ON c.id = k.id
                    WHERE c.document_id = %s::uuid AND (s.id IS NOT NULL OR k.id IS NOT NULL)
                    ORDER BY score DESC
                    LIMIT %s;
                    """,
                    (
                        vector_str,
                        document_id,
                        vector_str,
                        candidate_limit,
                        question,
                        document_id,
                        question,
                        question,
                        candidate_limit,
                        document_id,
                        match_count,
                    ),
                )
                results = cur.fetchall()
            else:
                cur.execute(
                    """
                    SELECT
                        id,
                        page_number,
                        section_title,
                        content,
                        ts_rank_cd(fts, plainto_tsquery('simple', %s))::FLOAT AS score
                    FROM document_chunks
                    WHERE document_id = %s::uuid AND fts @@ plainto_tsquery('simple', %s)
                    ORDER BY score DESC
                    LIMIT %s;
                    """,
                    (question, document_id, question, match_count),
                )
                results = cur.fetchall()

            if not results:
                cur.execute(
                    """
                    SELECT id, page_number, section_title, content, 0.01::FLOAT AS score
                    FROM document_chunks
                    WHERE document_id = %s::uuid
                    ORDER BY page_number ASC, id ASC
                    LIMIT %s;
                    """,
                    (document_id, match_count),
                )
                results = cur.fetchall()

            return results


def _open_stream_with_fallback(contents: list, system_instruction: str):
    """Open a streaming generation across verified Flash models with a 10s first-token timeout."""
    attempt_errors: list[str] = []

    for model_name in get_candidate_models():
        def _init_stream(m_name: str):
            stream = client.models.generate_content_stream(
                model=m_name,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.25,
                ),
            )
            it = iter(stream)
            first = next(it, None)
            return first, it

        pool = ThreadPoolExecutor(max_workers=1)
        try:
            future = pool.submit(_init_stream, model_name)
            first_chunk, iterator = future.result(timeout=10.0)
            pool.shutdown(wait=False)
            return model_name, first_chunk, iterator
        except FuturesTimeoutError:
            pool.shutdown(wait=False, cancel_futures=True)
            attempt_errors.append(f"{model_name}: timeout after 10s")
            continue
        except Exception as e:
            pool.shutdown(wait=False, cancel_futures=True)
            attempt_errors.append(f"{model_name}: {str(e)}")
            continue

    raise RuntimeError(" | ".join(attempt_errors) or "No active Gemini models available.")


def stream_rag_answer(
    document_id: str,
    question: str,
    history: list[dict],
    language: str = "auto",
    truncate_from_count: int | None = None,
) -> Generator[str, None, None]:
    """Stream grounded RAG responses via SSE and persist conversation turns in PostgreSQL."""
    if truncate_from_count is not None:
        truncate_chat_history(document_id, truncate_from_count)

    save_chat_message(document_id, "user", question)
    start_time = time.time()

    chunks = retrieve_hybrid_context(document_id, question, match_count=6)
    if not chunks:
        wait_msg = (
            "جاري استخراج النصوص من صفحات الكتاب المصوّر عبر الرؤية الذكية (Vision OCR)... انتظر بضع ثوانٍ حتى تكتمل الدفعة الأولى ثم أعد المحاولة."
            if language == "ar"
            else "Vision OCR is currently extracting text from the first pages of this scanned PDF. Please wait a few seconds and retry."
        )
        save_chat_message(document_id, "model", wait_msg)
        yield f"data: {json.dumps({'type': 'token', 'text': wait_msg}, ensure_ascii=False)}\n\n"
        yield f"data: {json.dumps({'type': 'done'})}\n\n"
        return

    sources = [
        {
            "page_number": c["page_number"],
            "snippet": c["content"][:180] + "...",
            "score": round(c["score"], 4),
        }
        for c in chunks
    ]
    yield f"data: {json.dumps({'type': 'sources', 'sources': sources}, ensure_ascii=False)}\n\n"

    context_blocks = "\n\n---\n\n".join(
        [f"[Page {c['page_number']}]\n{c['content']}" for c in chunks]
    )

    formatted_history = []
    for msg in history[-6:]:
        role = "user" if msg.get("role") == "user" else "model"
        cleaned_hist = re.sub(r"<<<FOLLOWUPS>>>.*$", "", msg.get("text", ""), flags=re.DOTALL).strip()
        if cleaned_hist:
            formatted_history.append(
                types.Content(role=role, parts=[types.Part.from_text(text=cleaned_hist)])
            )

    augmented_prompt = f"""
Retrieved Document Excerpts:
{context_blocks}

---
User Message: {question}
"""

    contents = formatted_history + [
        types.Content(role="user", parts=[types.Part.from_text(text=augmented_prompt)])
    ]

    lang_rule = LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS["auto"])
    full_system_instruction = f"{BASE_SYSTEM_PROMPT}\n\nLanguage Requirement:\n{lang_rule}"

    full_visible_text = ""
    saved_followups: list[str] = []
    active_model: str | None = None

    try:
        active_model, first_chunk, iterator = _open_stream_with_fallback(
            contents, full_system_instruction
        )
        yield f"data: {json.dumps({'type': 'meta', 'model': active_model}, ensure_ascii=False)}\n\n"

        marker = "<<<FOLLOWUPS>>>"
        pending_buffer = ""
        in_followups = False

        def handle_text_piece(piece: str):
            nonlocal pending_buffer, in_followups, full_visible_text
            if not piece:
                return []
            events = []
            if in_followups:
                pending_buffer += piece
                return events

            pending_buffer += piece
            if marker in pending_buffer:
                visible_part, followup_part = pending_buffer.split(marker, 1)
                if visible_part:
                    full_visible_text += visible_part
                    events.append(
                        f"data: {json.dumps({'type': 'token', 'text': visible_part}, ensure_ascii=False)}\n\n"
                    )
                pending_buffer = followup_part
                in_followups = True
            elif len(pending_buffer) > len(marker):
                safe_len = len(pending_buffer) - len(marker)
                to_emit = pending_buffer[:safe_len]
                pending_buffer = pending_buffer[safe_len:]
                full_visible_text += to_emit
                events.append(
                    f"data: {json.dumps({'type': 'token', 'text': to_emit}, ensure_ascii=False)}\n\n"
                )
            return events

        if first_chunk and getattr(first_chunk, "text", None):
            for ev in handle_text_piece(first_chunk.text):
                yield ev

        for chunk in iterator:
            if getattr(chunk, "text", None):
                for ev in handle_text_piece(chunk.text):
                    yield ev

        if not in_followups and pending_buffer:
            full_visible_text += pending_buffer
            yield f"data: {json.dumps({'type': 'token', 'text': pending_buffer}, ensure_ascii=False)}\n\n"
        elif in_followups and pending_buffer.strip():
            try:
                raw_json = pending_buffer.strip()
                json_match = re.search(r"\[.*\]", raw_json, flags=re.DOTALL)
                if json_match:
                    followups = json.loads(json_match.group(0))
                    if isinstance(followups, list):
                        saved_followups = followups[:3]
                        yield f"data: {json.dumps({'type': 'followups', 'questions': saved_followups}, ensure_ascii=False)}\n\n"
            except Exception:
                pass

        yield f"data: {json.dumps({'type': 'done'})}\n\n"
    except Exception as e:
        yield f"data: {json.dumps({'type': 'error', 'message': str(e)}, ensure_ascii=False)}\n\n"
    finally:
        if full_visible_text.strip():
            try:
                elapsed = f"{time.time() - start_time:.1f}s"
                save_chat_message(
                    document_id=document_id,
                    role="model",
                    text=full_visible_text,
                    sources=sources,
                    followups=saved_followups,
                    model_used=active_model,
                    response_time=elapsed,
                )
                
            except Exception:
                pass


def generate_document_summary(document_id: str, language: str = "auto") -> str:
    """Synthesize and persist an executive summary from indexed chunks across the document."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                WITH ranked AS (
                    SELECT
                        page_number,
                        content,
                        ROW_NUMBER() OVER (ORDER BY page_number ASC, id ASC) AS rn,
                        COUNT(*) OVER () AS total_cnt
                    FROM document_chunks
                    WHERE document_id = %s::uuid
                )
                SELECT page_number, content
                FROM ranked
                WHERE total_cnt <= 10
                    OR rn IN (
                    1,
                    GREATEST(1, total_cnt / 9),
                    GREATEST(1, (total_cnt * 2) / 9),
                    GREATEST(1, (total_cnt * 3) / 9),
                    GREATEST(1, (total_cnt * 4) / 9),
                    GREATEST(1, (total_cnt * 5) / 9),
                    GREATEST(1, (total_cnt * 6) / 9),
                    GREATEST(1, (total_cnt * 7) / 9),
                    GREATEST(1, (total_cnt * 8) / 9),
                    total_cnt
                )
                ORDER BY page_number ASC;
                """,
                (document_id,),
            )
            rows = cur.fetchall()

    if not rows:
        return (
            "لا توجد نصوص مفهرسة بعد لهذا المستند. انتظر اكتمال الاستخراج ثم أعد المحاولة."
            if language == "ar"
            else "No indexed text is available yet for this document."
        )

    excerpts = "\n\n---\n\n".join(
        [f"[Page {r['page_number']}]\n{r['content']}" for r in rows]
    )
    lang_rule = LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS["auto"])
    prompt = f"""
Create a comprehensive, well-structured Executive Brief of this document based on the excerpts below.
Include:
1. Core Subject & Purpose
2. Key Themes / Chapters Overview (with exact page citations)
3. Principal Takeaways & Conclusions

Language & Citation Requirement:
{lang_rule}

Document Excerpts:
{excerpts}
"""
    summary_text = ""
    for model_name in get_candidate_models():
        try:
            res = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.25),
            )
            if res.text and res.text.strip():
                summary_text = res.text.strip()
                break
        except Exception:
            continue

    if not summary_text:
        raise RuntimeError("Failed to generate executive summary.")

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE documents SET summary = %s WHERE id = %s::uuid;",
                (summary_text, document_id),
            )
        conn.commit()

    return summary_text