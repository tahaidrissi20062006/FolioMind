import re
import fitz  # PyMuPDF
from google.genai import types
from app.core.database import get_db_connection
from app.services.foliomind_ai import client, embed_query_fast, get_candidate_models
from app.services.storage_service import resolve_pdf_local_path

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

_SORTED_ORDINALS = sorted(ARABIC_ORDINALS.items(), key=lambda kv: len(kv[0]), reverse=True)


def _normalize_digits(text: str) -> str:
    trans = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
    return text.translate(trans)


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _diversify_chunks(
    rows: list[dict],
    limit: int,
    max_per_page: int = 2,
) -> list[dict]:
    """Limit chunks per (document_id, page_number) so context covers more unique pages."""
    if not rows:
        return []
    seen_ids: set = set()
    page_counts: dict[tuple[str, int], int] = {}
    selected: list[dict] = []
    overflow: list[dict] = []

    for row in rows:
        row_id = row.get("id")
        if row_id is not None:
            if row_id in seen_ids:
                continue
            seen_ids.add(row_id)

        key = (str(row.get("document_id", "")), int(row.get("page_number", 0)))
        count = page_counts.get(key, 0)
        if count < max_per_page:
            page_counts[key] = count + 1
            selected.append(row)
        else:
            overflow.append(row)

        if len(selected) >= limit:
            return selected

    for row in overflow:
        selected.append(row)
        if len(selected) >= limit:
            break
    return selected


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

    # Match compound Arabic ordinals first and mask matched text so shorter substrings don't double-match
    if re.search(r"(?:الصفحة|صفحة)", norm):
        masked = norm
        for word, num in _SORTED_ORDINALS:
            if word in masked:
                pages.add(num)
                masked = masked.replace(word, " ")

    return sorted(pages)[:10]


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


def _ocr_single_page_on_demand(
    user_id: str, document_id: str, page_number: int
) -> list[dict]:
    pdf_path = resolve_pdf_local_path(str(user_id), document_id)
    if not pdf_path:
        return []

    try:
        extracted_text = ""
        with fitz.open(pdf_path) as doc:
            if page_number < 1 or page_number > len(doc):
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


def retrieve_hybrid_context(
    user_id: str,
    document_id: str | None,
    question: str,
    match_count: int = 6,
    scope: str = "single",
) -> list[dict]:
    """Execute user-isolated single-document or cross-vault Hybrid RRF retrieval."""
    is_all = scope == "all" or not document_id
    effective_limit = max(1, min(20, 8 if is_all else match_count))
    sql_fetch_limit = effective_limit * 2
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
            query_vector = embed_query_fast(question)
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
                            sql_fetch_limit,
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
                            sql_fetch_limit,
                        ),
                    )
                results = _diversify_chunks(cur.fetchall(), effective_limit, max_per_page=2)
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
                        (question, user_id, question, sql_fetch_limit),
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
                        (question, user_id, document_id, question, sql_fetch_limit),
                    )
                results = _diversify_chunks(cur.fetchall(), effective_limit, max_per_page=2)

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


def search_exact_phrases(
    user_id: str,
    document_id: str | None,
    query: str,
    scope: str = "single",
    limit: int = 40,
) -> list[dict]:
    """Perform fast exact substring/phrase search across user's document or entire user vault."""
    clean_query = query.strip()
    if not clean_query:
        return []

    like_pattern = f"%{_escape_like(clean_query)}%"
    is_all = scope == "all" or not document_id
    sql_limit = max(1, min(100, limit)) * 2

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
                    WHERE d.user_id = %s::uuid AND c.content ILIKE %s ESCAPE '\\'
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
                      AND c.content ILIKE %s ESCAPE '\\'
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