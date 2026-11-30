import json
import os
import re
import time
from io import BytesIO
from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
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
    "en": "Respond strictly in English. For single-document mode use [p. 42]; for multi-document mode use [Document Title | p. 42].",
    "fr": "Respond strictly in French. For single-document mode use [p. 42]; for multi-document mode use [Document Title | p. 42].",
    "ar": "Respond strictly in Arabic. For single-document mode use [ص: 42]; for multi-document mode use [اسم المستند | ص: 42].",
    "auto": "Respond in the exact same language as the user's question. Use [ص: 42] (or [اسم المستند | ص: 42] in multi-document mode) for Arabic, and [p. 42] (or [Document Title | p. 42] in multi-document mode) for English/French.",
}

BASE_SYSTEM_PROMPT = """
You are "FolioMind", an interactive, high-precision academic and research AI assistant (comparable in clarity, depth, and conversational flow to Claude and Gemini).

Core Behavioral & Grounding Rules:
1. Grounding & Citations: Base factual claims on the "Retrieved Document Excerpts" below and append exact page citations after every claim, argument, or quote:
   - In Single-Document mode, cite as [p. 42] or [ص: 42].
   - In Multi-Document (All Vault) mode where excerpts come from different documents, always include the exact document title and page number inside brackets: [Document Title | p. 42] or [اسم المستند | ص: 42].
   - Always place each citation in its own separate bracket (never group multiple pages inside one bracket).
2. Cross-Document Synthesis & Comparison: When excerpts come from multiple documents in the vault, clearly attribute ideas to their respective books/documents and compare or synthesize across them accurately.
3. Conversational Intelligence: Fulfill requests for summaries, simplified explanations, quizzes, comparisons, or structured study notes using clean Markdown (headings, bullet points, numbered lists, code blocks, and bold highlights).
4. Honesty: Never fabricate facts or quotes not present in the retrieved excerpts.
5. Dynamic Follow-ups: At the very end of your response, on a new line, append exactly this tag followed by a valid JSON array of 3 concise, insightful follow-up questions in the same language as your response:
<<<FOLLOWUPS>>>["Question 1?", "Question 2?", "Question 3?"]
"""

GENERAL_SYSTEM_PROMPT = """
You are "FolioMind General AI", an expert, versatile research, coding, and analytical AI assistant.

Core Rules:
1. Answer the user's question directly, accurately, and comprehensively using your full general knowledge across science, programming, history, writing, and analysis.
2. Use clean Markdown formatting (headings, bullet points, numbered lists, bold terms, and fenced code blocks with language tags for code).
3. Dynamic Follow-ups: At the very end of your response, on a new line, append exactly this tag followed by a valid JSON array of 3 concise, insightful follow-up questions in the same language as your response:
<<<FOLLOWUPS>>>["Question 1?", "Question 2?", "Question 3?"]
"""


def _normalize_digits(text: str) -> str:
    trans = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
    return text.translate(trans)


def extract_requested_pages(question: str) -> list[int]:
    norm = _normalize_digits(question)
    pages: set[int] = set()

    for m in re.finditer(
        r"(?:صفح(?:ة|ات)|ص|pages?|pp?\.?)\s*:?\s*(\d{1,4})\s*(?:-|–|إلى|الى|to)\s*(\d{1,4})",
        norm,
        flags=re.IGNORECASE,
    ):
        start_p, end_p = int(m.group(1)), int(m.group(2))
        if 1 <= start_p <= end_p and (end_p - start_p) <= 10:
            pages.update(range(start_p, end_p + 1))

    for m in re.finditer(
        r"(?:الصفحة|صفحة|ص|page|p\.)\s*:?\s*(\d{1,4})\b",
        norm,
        flags=re.IGNORECASE,
    ):
        p = int(m.group(1))
        if p >= 1:
            pages.add(p)

    if re.search(r"(?:الصفحة|صفحة)", norm):
        for word, num in ARABIC_ORDINALS.items():
            if word in norm:
                pages.add(num)

    return sorted(pages)


def is_broad_document_query(question: str) -> bool:
    q = question.lower()
    broad_keywords = (
        "اختبار", "أسئلة", "اسئلة", "quiz", "test my",
        "محتوى هذا المستند", "محتوى المستند", "محتوى الكتاب",
        "فهرس", "الأبواب", "الابواب", "الفصول", "chapters",
        "لخص الكتاب", "ملخص شامل", "أهم أفكار", "core thesis",
        "قارن بين", "جميع الكتب", "كل الكتب", "في الخزنة", "all documents",
    )
    return any(kw in q for kw in broad_keywords)


def save_chat_message(
    user_id: str,
    document_id: str | None,
    role: str,
    text: str,
    sources: list | None = None,
    followups: list | None = None,
    model_used: str | None = None,
    response_time: str | None = None,
) -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO chat_messages (
                    user_id, document_id, role, text, sources, followups, model_used, response_time
                )
                VALUES (%s::uuid, %s::uuid, %s, %s, %s::jsonb, %s::jsonb, %s, %s);
                """,
                (
                    user_id,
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


def truncate_chat_history(user_id: str, document_id: str | None, keep_count: int) -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if document_id:
                cur.execute(
                    """
                    DELETE FROM chat_messages
                    WHERE id IN (
                        SELECT id FROM chat_messages
                        WHERE user_id = %s::uuid AND document_id = %s::uuid
                        ORDER BY id ASC
                        OFFSET %s
                    );
                    """,
                    (user_id, document_id, max(0, keep_count)),
                )
            else:
                cur.execute(
                    """
                    DELETE FROM chat_messages
                    WHERE id IN (
                        SELECT id FROM chat_messages
                        WHERE user_id = %s::uuid AND document_id IS NULL
                        ORDER BY id ASC
                        OFFSET %s
                    );
                    """,
                    (user_id, max(0, keep_count)),
                )
        conn.commit()


def get_chat_history(user_id: str, document_id: str | None) -> list[dict]:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if document_id:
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
                    WHERE user_id = %s::uuid AND document_id = %s::uuid
                    ORDER BY id ASC;
                    """,
                    (user_id, document_id),
                )
            else:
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
                    WHERE user_id = %s::uuid AND document_id IS NULL
                    ORDER BY id ASC;
                    """,
                    (user_id,),
                )
            return cur.fetchall()


def clear_chat_history(user_id: str, document_id: str | None) -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if document_id:
                cur.execute(
                    "DELETE FROM chat_messages WHERE user_id = %s::uuid AND document_id = %s::uuid;",
                    (user_id, document_id),
                )
            else:
                cur.execute(
                    "DELETE FROM chat_messages WHERE user_id = %s::uuid AND document_id IS NULL;",
                    (user_id,),
                )
        conn.commit()


def get_candidate_models() -> list[str]:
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


def _ocr_single_page_on_demand(user_id: str, document_id: str, page_number: int) -> list[dict]:
    scoped_pdf = os.path.join(settings.UPLOAD_DIR, str(user_id), f"{document_id}.pdf")
    legacy_pdf = os.path.join(settings.UPLOAD_DIR, f"{document_id}.pdf")
    pdf_path = scoped_pdf if os.path.exists(scoped_pdf) else legacy_pdf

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
                    WITH ins AS (
                        INSERT INTO document_chunks (document_id, page_number, content)
                        SELECT %s::uuid, %s, %s
                        WHERE EXISTS (
                            SELECT 1 FROM documents WHERE id = %s::uuid AND user_id = %s::uuid
                        )
                        RETURNING id, document_id, page_number, section_title, content
                    )
                    SELECT
                        ins.id,
                        ins.document_id::text AS document_id,
                        d.title AS document_title,
                        ins.page_number,
                        ins.section_title,
                        ins.content,
                        1.0::FLOAT AS score
                    FROM ins
                    JOIN documents d ON ins.document_id = d.id;
                    """,
                    (document_id, page_number, cleaned, document_id, user_id),
                )
                row = cur.fetchone()
                if row:
                    inserted.append(row)
            conn.commit()
        return inserted
    except Exception:
        return []


def _embed_query_fast(question: str) -> list[float] | None:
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


def retrieve_hybrid_context(
    user_id: str,
    document_id: str | None,
    question: str,
    match_count: int = 6,
    scope: str = "single",
) -> list[dict]:
    """Execute user-isolated single-document or cross-vault Hybrid RRF retrieval."""
    is_all = scope == "all" or not document_id
    effective_limit = 8 if is_all else match_count
    requested_pages = [] if is_all else extract_requested_pages(question)

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            # 1. Direct page lookup in single-document mode
            if requested_pages and document_id:
                cur.execute(
                    """
                    SELECT
                        c.id,
                        c.document_id::text AS document_id,
                        d.title AS document_title,
                        c.page_number,
                        c.section_title,
                        c.content,
                        1.0::FLOAT AS score
                    FROM document_chunks c
                    JOIN documents d ON c.document_id = d.id
                    WHERE d.user_id = %s::uuid
                      AND c.document_id = %s::uuid
                      AND c.page_number = ANY(%s)
                    ORDER BY c.page_number ASC, c.id ASC;
                    """,
                    (user_id, document_id, requested_pages),
                )
                page_rows = cur.fetchall()

                found_pages = {r["page_number"] for r in page_rows}
                for p in requested_pages:
                    if p not in found_pages:
                        page_rows.extend(_ocr_single_page_on_demand(user_id, document_id, p))

                if page_rows:
                    page_rows.sort(key=lambda r: (r["page_number"], r["id"]))
                    return page_rows[:10]

            # 2. Stratified sampling for broad quiz/summary/comparison queries
            if is_broad_document_query(question):
                if is_all:
                    cur.execute(
                        """
                        WITH per_doc AS (
                            SELECT
                                c.id,
                                c.document_id::text AS document_id,
                                d.title AS document_title,
                                c.page_number,
                                c.section_title,
                                c.content,
                                ROW_NUMBER() OVER (
                                    PARTITION BY c.document_id
                                    ORDER BY c.page_number ASC, c.id ASC
                                ) AS doc_rn,
                                COUNT(*) OVER (PARTITION BY c.document_id) AS doc_cnt
                            FROM document_chunks c
                            JOIN documents d ON c.document_id = d.id
                            WHERE d.user_id = %s::uuid
                        )
                        SELECT id, document_id, document_title, page_number, section_title, content, 0.85::FLOAT AS score
                        FROM per_doc
                        WHERE doc_rn IN (1, GREATEST(1, doc_cnt / 2), doc_cnt)
                        ORDER BY document_title ASC, page_number ASC
                        LIMIT 10;
                        """,
                        (user_id,),
                    )
                else:
                    cur.execute(
                        """
                        WITH ranked AS (
                            SELECT
                                c.id,
                                c.document_id::text AS document_id,
                                d.title AS document_title,
                                c.page_number,
                                c.section_title,
                                c.content,
                                ROW_NUMBER() OVER (ORDER BY c.page_number ASC, c.id ASC) AS rn,
                                COUNT(*) OVER () AS total_cnt
                            FROM document_chunks c
                            JOIN documents d ON c.document_id = d.id
                            WHERE d.user_id = %s::uuid AND c.document_id = %s::uuid
                        )
                        SELECT id, document_id, document_title, page_number, section_title, content, 0.85::FLOAT AS score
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
                        (user_id, document_id),
                    )
                stratified = cur.fetchall()
                if stratified:
                    return stratified

            # 3. Hybrid RRF (Semantic Vector + GIN Keyword Search) scoped strictly to user_id
            query_vector = _embed_query_fast(question)
            candidate_limit = effective_limit * 2

            if query_vector is not None:
                vector_str = f"[{','.join(map(str, query_vector))}]"
                if is_all:
                    cur.execute(
                        """
                        WITH semantic_search AS (
                            SELECT c.id, ROW_NUMBER() OVER (ORDER BY c.embedding <=> %s::vector) AS rank
                            FROM document_chunks c
                            JOIN documents d ON c.document_id = d.id
                            WHERE d.user_id = %s::uuid AND c.embedding IS NOT NULL
                            ORDER BY c.embedding <=> %s::vector
                            LIMIT %s
                        ),
                        keyword_search AS (
                            SELECT c.id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(c.fts, plainto_tsquery('simple', %s)) DESC) AS rank
                            FROM document_chunks c
                            JOIN documents d ON c.document_id = d.id
                            WHERE d.user_id = %s::uuid AND c.fts @@ plainto_tsquery('simple', %s)
                            ORDER BY ts_rank_cd(c.fts, plainto_tsquery('simple', %s)) DESC
                            LIMIT %s
                        )
                        SELECT
                            c.id,
                            c.document_id::text AS document_id,
                            d.title AS document_title,
                            c.page_number,
                            c.section_title,
                            c.content,
                            (COALESCE(1.0 / (60 + s.rank), 0.0) + COALESCE(1.0 / (60 + k.rank), 0.0))::FLOAT AS score
                        FROM document_chunks c
                        JOIN documents d ON c.document_id = d.id
                        LEFT JOIN semantic_search s ON c.id = s.id
                        LEFT JOIN keyword_search k ON c.id = k.id
                        WHERE d.user_id = %s::uuid AND (s.id IS NOT NULL OR k.id IS NOT NULL)
                        ORDER BY score DESC
                        LIMIT %s;
                        """,
                        (
                            vector_str,
                            user_id,
                            vector_str,
                            candidate_limit,
                            question,
                            user_id,
                            question,
                            question,
                            candidate_limit,
                            user_id,
                            effective_limit,
                        ),
                    )
                else:
                    cur.execute(
                        """
                        WITH semantic_search AS (
                            SELECT c.id, ROW_NUMBER() OVER (ORDER BY c.embedding <=> %s::vector) AS rank
                            FROM document_chunks c
                            JOIN documents d ON c.document_id = d.id
                            WHERE d.user_id = %s::uuid AND c.document_id = %s::uuid AND c.embedding IS NOT NULL
                            ORDER BY c.embedding <=> %s::vector
                            LIMIT %s
                        ),
                        keyword_search AS (
                            SELECT c.id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(c.fts, plainto_tsquery('simple', %s)) DESC) AS rank
                            FROM document_chunks c
                            JOIN documents d ON c.document_id = d.id
                            WHERE d.user_id = %s::uuid AND c.document_id = %s::uuid AND c.fts @@ plainto_tsquery('simple', %s)
                            ORDER BY ts_rank_cd(c.fts, plainto_tsquery('simple', %s)) DESC
                            LIMIT %s
                        )
                        SELECT
                            c.id,
                            c.document_id::text AS document_id,
                            d.title AS document_title,
                            c.page_number,
                            c.section_title,
                            c.content,
                            (COALESCE(1.0 / (60 + s.rank), 0.0) + COALESCE(1.0 / (60 + k.rank), 0.0))::FLOAT AS score
                        FROM document_chunks c
                        JOIN documents d ON c.document_id = d.id
                        LEFT JOIN semantic_search s ON c.id = s.id
                        LEFT JOIN keyword_search k ON c.id = k.id
                        WHERE d.user_id = %s::uuid AND c.document_id = %s::uuid AND (s.id IS NOT NULL OR k.id IS NOT NULL)
                        ORDER BY score DESC
                        LIMIT %s;
                        """,
                        (
                            vector_str,
                            user_id,
                            document_id,
                            vector_str,
                            candidate_limit,
                            question,
                            user_id,
                            document_id,
                            question,
                            question,
                            candidate_limit,
                            user_id,
                            document_id,
                            effective_limit,
                        ),
                    )
                results = cur.fetchall()
            else:
                if is_all:
                    cur.execute(
                        """
                        SELECT
                            c.id,
                            c.document_id::text AS document_id,
                            d.title AS document_title,
                            c.page_number,
                            c.section_title,
                            c.content,
                            ts_rank_cd(c.fts, plainto_tsquery('simple', %s))::FLOAT AS score
                        FROM document_chunks c
                        JOIN documents d ON c.document_id = d.id
                        WHERE d.user_id = %s::uuid AND c.fts @@ plainto_tsquery('simple', %s)
                        ORDER BY score DESC
                        LIMIT %s;
                        """,
                        (question, user_id, question, effective_limit),
                    )
                else:
                    cur.execute(
                        """
                        SELECT
                            c.id,
                            c.document_id::text AS document_id,
                            d.title AS document_title,
                            c.page_number,
                            c.section_title,
                            c.content,
                            ts_rank_cd(c.fts, plainto_tsquery('simple', %s))::FLOAT AS score
                        FROM document_chunks c
                        JOIN documents d ON c.document_id = d.id
                        WHERE d.user_id = %s::uuid AND c.document_id = %s::uuid AND c.fts @@ plainto_tsquery('simple', %s)
                        ORDER BY score DESC
                        LIMIT %s;
                        """,
                        (question, user_id, document_id, question, effective_limit),
                    )
                results = cur.fetchall()

            if not results:
                if is_all:
                    cur.execute(
                        """
                        SELECT
                            c.id,
                            c.document_id::text AS document_id,
                            d.title AS document_title,
                            c.page_number,
                            c.section_title,
                            c.content,
                            0.01::FLOAT AS score
                        FROM document_chunks c
                        JOIN documents d ON c.document_id = d.id
                        WHERE d.user_id = %s::uuid
                        ORDER BY d.created_at DESC, c.page_number ASC
                        LIMIT %s;
                        """,
                        (user_id, effective_limit),
                    )
                else:
                    cur.execute(
                        """
                        SELECT
                            c.id,
                            c.document_id::text AS document_id,
                            d.title AS document_title,
                            c.page_number,
                            c.section_title,
                            c.content,
                            0.01::FLOAT AS score
                        FROM document_chunks c
                        JOIN documents d ON c.document_id = d.id
                        WHERE d.user_id = %s::uuid AND c.document_id = %s::uuid
                        ORDER BY c.page_number ASC, c.id ASC
                        LIMIT %s;
                        """,
                        (user_id, document_id, effective_limit),
                    )
                results = cur.fetchall()

            return results


def _open_stream_with_fallback(contents: list, system_instruction: str, temperature: float = 0.25):
    attempt_errors: list[str] = []

    for model_name in get_candidate_models():
        def _init_stream(m_name: str):
            stream = client.models.generate_content_stream(
                model=m_name,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=temperature,
                ),
            )
            it = iter(stream)
            first = next(it, None)
            return first, it

        pool = ThreadPoolExecutor(max_workers=1)
        try:
            future = pool.submit(_init_stream, model_name)
            first_chunk, iterator = future.result(timeout=12.0)
            pool.shutdown(wait=False)
            return model_name, first_chunk, iterator
        except FuturesTimeoutError:
            pool.shutdown(wait=False, cancel_futures=True)
            attempt_errors.append(f"{model_name}: timeout after 12s")
            continue
        except Exception as e:
            pool.shutdown(wait=False, cancel_futures=True)
            attempt_errors.append(f"{model_name}: {str(e)}")
            continue

    raise RuntimeError(" | ".join(attempt_errors) or "No active Gemini models available.")


def stream_rag_answer(
    user_id: str,
    document_id: str | None,
    question: str,
    history: list[dict] | None = None,
    language: str = "en",
    truncate_from_count: int | None = None,
    scope: str = "single",
) -> Generator[str, None, None]:
    """Stream grounded RAG responses (single doc or user vault) OR unrestricted General AI chat."""
    start_time = time.time()
    is_general = scope == "general" or not document_id
    effective_doc_id = None if is_general else document_id

    if truncate_from_count is not None:
        truncate_chat_history(user_id, effective_doc_id, truncate_from_count)
    save_chat_message(user_id, effective_doc_id, "user", question)

    sources: list[dict] = []
    if is_general:
        yield f"data: {json.dumps({'type': 'sources', 'sources': []}, ensure_ascii=False)}\n\n"
        user_prompt = question
        lang_rule = (
            "Respond strictly in clear, well-structured Arabic."
            if language == "ar"
            else "Respond strictly in clear, well-structured French."
            if language == "fr"
            else "Respond strictly in clear, well-structured English."
            if language == "en"
            else "Respond in the exact same language as the user's question."
        )
        full_system_instruction = f"{GENERAL_SYSTEM_PROMPT}\n\nLanguage Requirement:\n{lang_rule}"
        temperature = 0.45
    else:
        chunks = retrieve_hybrid_context(
            user_id=user_id,
            document_id=document_id,
            question=question,
            match_count=8 if scope == "all" else 6,
            scope=scope,
        )

        if not chunks:
            no_info = (
                "عذراً، لم أجد معلومات كافية في مستنداتك للإجابة عن هذا السؤال. جرّب التبديل إلى «مساعد عام» للأسئلة خارج الكتب."
                if language == "ar"
                else "Désolé, aucune information pertinente trouvée dans vos documents. Essayez le mode « Assistant Général »."
                if language == "fr"
                else "Sorry, I could not find enough information in your documents. Switch to « General AI » for questions outside your books."
            )
            save_chat_message(user_id, effective_doc_id, "model", no_info, [])
            yield f"data: {json.dumps({'type': 'sources', 'sources': []}, ensure_ascii=False)}\n\n"
            yield f"data: {json.dumps({'type': 'token', 'text': no_info}, ensure_ascii=False)}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
            return

        sources = [
            {
                "document_id": str(c["document_id"]),
                "document_title": c["document_title"],
                "page_number": c["page_number"],
                "snippet": c["content"][:180] + "...",
                "score": round(c["score"], 4),
            }
            for c in chunks
        ]
        yield f"data: {json.dumps({'type': 'sources', 'sources': sources}, ensure_ascii=False)}\n\n"

        if scope == "all":
            context_blocks = "\n\n---\n\n".join(
                [
                    f"[Document: {c['document_title']} | Page {c['page_number']}]\n{c['content']}"
                    for c in chunks
                ]
            )
        else:
            context_blocks = "\n\n---\n\n".join(
                [f"[Page {c['page_number']}]\n{c['content']}" for c in chunks]
            )

        mode_label = (
            "MULTI-DOCUMENT VAULT SEARCH (All User Indexed Books)"
            if scope == "all"
            else "SINGLE-DOCUMENT SEARCH (Current Book Only)"
        )

        user_prompt = f"""
Search Mode: {mode_label}

Retrieved Document Excerpts:
{context_blocks}

---
User Message: {question}
"""
        lang_rule = LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS["auto"])
        full_system_instruction = f"{BASE_SYSTEM_PROMPT}\n\nLanguage Requirement:\n{lang_rule}"
        temperature = 0.25

    formatted_history = []
    for msg in (history or [])[-6:]:
        role = "user" if msg.get("role") == "user" else "model"
        cleaned_hist = re.sub(
            r"<<<FOLLOWUPS>>>.*$", "", msg.get("text", ""), flags=re.DOTALL
        ).strip()
        if cleaned_hist:
            formatted_history.append(
                types.Content(role=role, parts=[types.Part.from_text(text=cleaned_hist)])
            )

    contents = formatted_history + [
        types.Content(role="user", parts=[types.Part.from_text(text=user_prompt)])
    ]

    full_visible_text = ""
    saved_followups: list[str] = []
    active_model: str | None = None

    try:
        active_model, first_chunk, iterator = _open_stream_with_fallback(
            contents, full_system_instruction, temperature=temperature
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
                        saved_followups = [str(q) for q in followups[:3]]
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
                    user_id=user_id,
                    document_id=effective_doc_id,
                    role="model",
                    text=full_visible_text,
                    sources=sources,
                    followups=saved_followups,
                    model_used=active_model,
                    response_time=elapsed,
                )
            except Exception:
                pass


def generate_document_summary(user_id: str, document_id: str, language: str = "auto") -> str:
    """Synthesize and persist an executive summary for a user-owned document."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                WITH ranked AS (
                    SELECT
                        c.page_number,
                        c.content,
                        ROW_NUMBER() OVER (ORDER BY c.page_number ASC, c.id ASC) AS rn,
                        COUNT(*) OVER () AS total_cnt
                    FROM document_chunks c
                    JOIN documents d ON c.document_id = d.id
                    WHERE d.user_id = %s::uuid AND c.document_id = %s::uuid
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
                (user_id, document_id),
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
                "UPDATE documents SET summary = %s WHERE id = %s::uuid AND user_id = %s::uuid;",
                (summary_text, document_id, user_id),
            )
        conn.commit()

    return summary_text


def generate_study_kit(
    user_id: str,
    document_id: str,
    language: str = "auto",
    scope: str = "single",
    topic: str = "",
) -> dict:
    """Generate an interactive 5-question MCQ quiz and 6 flashcards grounded in user's document(s)."""
    if topic.strip():
        rows = retrieve_hybrid_context(
            user_id, document_id, topic.strip(), match_count=8, scope=scope
        )
    else:
        rows = retrieve_hybrid_context(
            user_id,
            document_id,
            "أنشئ اختباراً شاملاً وأهم المفاهيم في محتوى الكتاب",
            match_count=8,
            scope=scope,
        )

    if not rows:
        raise RuntimeError(
            "لا توجد نصوص مفهرسة بعد لهذا المستند. انتظر اكتمال الاستخراج ثم أعد المحاولة."
            if language == "ar"
            else "No indexed text is available yet for this document."
        )

    excerpts = "\n\n---\n\n".join(
        [
            f"[Document: {r.get('document_title', '')} | Page {r['page_number']}]\n{r['content']}"
            for r in rows
        ]
    )

    target_lang = (
        "Arabic"
        if language == "ar"
        else "French"
        if language == "fr"
        else "English"
        if language == "en"
        else "the exact same language as the document excerpts"
    )

    prompt = f"""
You are an expert academic tutor. Based strictly on the Document Excerpts below, create an interactive study kit in {target_lang} containing:
1. "quiz": Exactly 5 multiple-choice questions testing deep comprehension of the text. Each item must have:
   - "question": string
   - "options": array of exactly 4 distinct answer choices (strings, without A/B/C/D prefixes)
   - "correct_index": integer (0, 1, 2, or 3) indicating the single correct option
   - "explanation": concise explanation proving why the answer is correct based on the text
   - "page_number": integer page number from the excerpt
   - "document_title": exact document title string from the excerpt header
2. "flashcards": Exactly 6 concise study flashcards covering key concepts, definitions, or rules. Each item must have:
   - "front": clear question, term, or prompt (string)
   - "back": accurate, concise answer or definition (string)
   - "page_number": integer page number from the excerpt
   - "document_title": exact document title string from the excerpt header

Return ONLY valid JSON matching this exact structure (no markdown fences, no commentary):
{{
  "quiz": [
    {{
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "correct_index": 0,
      "explanation": "...",
      "page_number": 1,
      "document_title": "..."
    }}
  ],
  "flashcards": [
    {{
      "front": "...",
      "back": "...",
      "page_number": 1,
      "document_title": "..."
    }}
  ]
}}

Document Excerpts:
{excerpts}
"""

    raw_output = ""
    for model_name in get_candidate_models():
        try:
            res = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.2,
                    response_mime_type="application/json",
                ),
            )
            if res.text and res.text.strip():
                raw_output = res.text.strip()
                break
        except Exception:
            continue

    if not raw_output:
        raise RuntimeError("Failed to generate interactive quiz and flashcards.")

    json_match = re.search(r"\{.*\}", raw_output, flags=re.DOTALL)
    if not json_match:
        raise RuntimeError("Invalid JSON format returned by model.")

    parsed = json.loads(json_match.group(0))
    quiz = parsed.get("quiz", [])
    flashcards = parsed.get("flashcards", [])

    clean_quiz = []
    for item in quiz[:6]:
        opts = item.get("options", [])
        if isinstance(opts, list) and len(opts) >= 2:
            clean_quiz.append(
                {
                    "question": str(item.get("question", "")),
                    "options": [str(o) for o in opts[:4]],
                    "correct_index": int(item.get("correct_index", 0)),
                    "explanation": str(item.get("explanation", "")),
                    "page_number": int(item.get("page_number", rows[0]["page_number"])),
                    "document_title": str(
                        item.get("document_title", rows[0].get("document_title", ""))
                    ),
                }
            )

    clean_cards = []
    for card in flashcards[:8]:
        if card.get("front") and card.get("back"):
            clean_cards.append(
                {
                    "front": str(card.get("front", "")),
                    "back": str(card.get("back", "")),
                    "page_number": int(card.get("page_number", rows[0]["page_number"])),
                    "document_title": str(
                        card.get("document_title", rows[0].get("document_title", ""))
                    ),
                }
            )

    return {"quiz": clean_quiz, "flashcards": clean_cards}


def search_exact_phrases(
    user_id: str,
    document_id: str,
    query: str,
    scope: str = "single",
    limit: int = 40,
) -> list[dict]:
    """Perform fast exact substring/phrase search across user's document or entire user vault."""
    clean_query = query.strip()
    if not clean_query:
        return []

    like_pattern = f"%{clean_query}%"
    is_all = scope == "all"
    sql_limit = limit * 2

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if is_all:
                cur.execute(
                    """
                    SELECT
                        c.document_id::text AS document_id,
                        d.title AS document_title,
                        c.page_number,
                        c.content,
                        GREATEST(
                            1,
                            (LENGTH(LOWER(c.content)) - LENGTH(REPLACE(LOWER(c.content), LOWER(%s), '')))
                            / GREATEST(1, LENGTH(%s))
                        )::INT AS match_count
                    FROM document_chunks c
                    JOIN documents d ON c.document_id = d.id
                    WHERE d.user_id = %s::uuid AND c.content ILIKE %s
                    ORDER BY match_count DESC, d.created_at DESC, c.page_number ASC
                    LIMIT %s;
                    """,
                    (clean_query, clean_query, user_id, like_pattern, sql_limit),
                )
            else:
                cur.execute(
                    """
                    SELECT
                        c.document_id::text AS document_id,
                        d.title AS document_title,
                        c.page_number,
                        c.content,
                        GREATEST(
                            1,
                            (LENGTH(LOWER(c.content)) - LENGTH(REPLACE(LOWER(c.content), LOWER(%s), '')))
                            / GREATEST(1, LENGTH(%s))
                        )::INT AS match_count
                    FROM document_chunks c
                    JOIN documents d ON c.document_id = d.id
                    WHERE d.user_id = %s::uuid
                      AND c.document_id = %s::uuid
                      AND c.content ILIKE %s
                    ORDER BY c.page_number ASC, c.id ASC
                    LIMIT %s;
                    """,
                    (clean_query, clean_query, user_id, document_id, like_pattern, sql_limit),
                )
            rows = cur.fetchall()

    results: list[dict] = []
    seen_pages: dict[tuple[str, int], int] = {}
    lower_q = clean_query.lower()

    for r in rows:
        page_key = (r["document_id"], r["page_number"])
        if page_key in seen_pages:
            existing_idx = seen_pages[page_key]
            results[existing_idx]["match_count"] += r["match_count"]
            continue

        if len(results) >= limit:
            break

        content = r["content"]
        idx = content.lower().find(lower_q)
        if idx != -1:
            start = max(0, idx - 110)
            end = min(len(content), idx + len(clean_query) + 140)
            prefix = "..." if start > 0 else ""
            suffix = "..." if end < len(content) else ""
            snippet = f"{prefix}{content[start:end].strip()}{suffix}"
        else:
            snippet = content[:240].strip() + ("..." if len(content) > 240 else "")

        seen_pages[page_key] = len(results)
        results.append(
            {
                "document_id": r["document_id"],
                "document_title": r["document_title"],
                "page_number": r["page_number"],
                "match_count": r["match_count"],
                "snippet": snippet,
            }
        )

    return results


def _apply_paragraph_direction(paragraph, is_rtl: bool):
    if is_rtl:
        pPr = paragraph._p.get_or_add_pPr()
        bidi = OxmlElement("w:bidi")
        pPr.append(bidi)
        paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT


def _add_formatted_runs(paragraph, text: str, is_rtl: bool, base_color: RGBColor | None = None):
    tokens = re.split(r"(\*\*[^*]+\*\*|`[^`]+`)", text)
    for token in tokens:
        if not token:
            continue
        is_bold = False
        clean_tok = token
        if token.startswith("**") and token.endswith("**") and len(token) > 4:
            is_bold = True
            clean_tok = token[2:-2]
        elif token.startswith("`") and token.endswith("`") and len(token) > 2:
            clean_tok = token[1:-1]

        run = paragraph.add_run(clean_tok)
        run.bold = is_bold
        run.font.name = "Arial"
        run.font.size = Pt(11.5)
        if base_color:
            run.font.color.rgb = base_color
        if is_rtl:
            rPr = run._r.get_or_add_rPr()
            rtl = OxmlElement("w:rtl")
            rPr.append(rtl)


def generate_docx_bytes(title: str, markdown_content: str) -> bytes:
    """Convert Markdown research output into a styled, RTL-aware Microsoft Word (.docx) file."""
    doc = Document()
    is_rtl = bool(re.search(r"[\u0600-\u06FF]", f"{title}\n{markdown_content}"))

    title_para = doc.add_paragraph()
    _apply_paragraph_direction(title_para, is_rtl)
    title_run = title_para.add_run(title)
    title_run.bold = True
    title_run.font.name = "Arial"
    title_run.font.size = Pt(16)
    title_run.font.color.rgb = RGBColor(30, 27, 75)
    if is_rtl:
        title_run._r.get_or_add_rPr().append(OxmlElement("w:rtl"))

    sub_para = doc.add_paragraph()
    _apply_paragraph_direction(sub_para, is_rtl)
    sub_text = (
        "تم التصدير بواسطة FolioMind AI Research Studio"
        if is_rtl
        else "Exported via FolioMind AI Research Studio"
    )
    sub_run = sub_para.add_run(sub_text)
    sub_run.font.name = "Arial"
    sub_run.font.size = Pt(9.5)
    sub_run.font.color.rgb = RGBColor(100, 116, 139)
    if is_rtl:
        sub_run._r.get_or_add_rPr().append(OxmlElement("w:rtl"))

    doc.add_paragraph()

    for raw_line in markdown_content.splitlines():
        line = raw_line.strip()
        if not line:
            doc.add_paragraph()
            continue

        if re.match(r"^(-{3,}|\*{3,})$", line):
            hr_p = doc.add_paragraph("________________________________________")
            _apply_paragraph_direction(hr_p, is_rtl)
            continue

        if line.startswith("### "):
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            r = p.add_run(line[4:])
            r.bold = True
            r.font.name = "Arial"
            r.font.size = Pt(12.5)
            r.font.color.rgb = RGBColor(3, 105, 161)
            if is_rtl:
                r._r.get_or_add_rPr().append(OxmlElement("w:rtl"))
            continue

        if line.startswith("## "):
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            r = p.add_run(line[3:])
            r.bold = True
            r.font.name = "Arial"
            r.font.size = Pt(14)
            r.font.color.rgb = RGBColor(49, 46, 129)
            if is_rtl:
                r._r.get_or_add_rPr().append(OxmlElement("w:rtl"))
            continue

        if line.startswith("# "):
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            r = p.add_run(line[2:])
            r.bold = True
            r.font.name = "Arial"
            r.font.size = Pt(15.5)
            r.font.color.rgb = RGBColor(15, 23, 42)
            if is_rtl:
                r._r.get_or_add_rPr().append(OxmlElement("w:rtl"))
            continue

        if line.startswith("> "):
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            _add_formatted_runs(p, f"❝ {line[2:]} ❞", is_rtl, RGBColor(71, 85, 105))
            continue

        if re.match(r"^[-*•]\s+", line):
            clean_bullet = re.sub(r"^[-*•]\s+", "", line)
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            _add_formatted_runs(p, f"• {clean_bullet}", is_rtl, RGBColor(30, 41, 59))
            continue

        p = doc.add_paragraph()
        _apply_paragraph_direction(p, is_rtl)
        _add_formatted_runs(p, line, is_rtl, RGBColor(30, 41, 59))

    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()