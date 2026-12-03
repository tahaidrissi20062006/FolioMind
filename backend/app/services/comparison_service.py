import json
import os
import re
from google import genai
from google.genai import types
from app.core.config import settings
from app.core.database import get_db_connection
from app.services.foliomind_ai import get_candidate_models
from app.services.retrieval_service import retrieve_hybrid_context
from app.services.study_service import LANGUAGE_INSTRUCTIONS


def _norm_title(text: str) -> str:
    cleaned = re.sub(r"\.pdf$", "", text.strip(), flags=re.IGNORECASE)
    cleaned = re.sub(r"[_\-\.\(\)]+", " ", cleaned)
    cleaned = re.sub(r"[Ø£Ø¥Ø¢]", "Ø§", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip().lower()


def _match_user_document_by_name(user_id: str, side_text: str) -> str | None:
    needle = _norm_title(side_text)
    if len(needle) < 3:
        return None

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, title
                FROM documents
                WHERE user_id = %s::uuid;
                """,
                (user_id,),
            )
            docs = cur.fetchall()

    needle_tokens = [tok for tok in needle.split() if len(tok) >= 2]
    for d in docs:
        haystack = _norm_title(str(d["title"]))
        if needle == haystack or needle in haystack or haystack in needle:
            return str(d["id"])
        if needle_tokens and all(tok in haystack for tok in needle_tokens):
            return str(d["id"])
    return None


def _interleave_by_document(chunks: list[dict], limit: int) -> list[dict]:
    seen: set[tuple[str, int, str]] = set()
    buckets: dict[str, list[dict]] = {}

    for c in chunks:
        doc_key = str(c.get("document_title") or "")
        page_key = int(c.get("page_number") or 0)
        snippet_key = str(c.get("content") or "")[:80]
        sig = (doc_key, page_key, snippet_key)
        if sig in seen:
            continue
        seen.add(sig)
        buckets.setdefault(doc_key, []).append(c)

    balanced: list[dict] = []
    doc_lists = list(buckets.values())
    idx = 0
    while len(balanced) < limit and doc_lists:
        progressed = False
        for lst in doc_lists:
            if idx < len(lst) and len(balanced) < limit:
                balanced.append(lst[idx])
                progressed = True
        if not progressed:
            break
        idx += 1
    return balanced


def _normalize_comparison(raw: dict, query: str) -> dict:
    title = str(raw.get("title") or query).strip()
    overview = str(raw.get("overview") or "").strip()

    raw_rows = raw.get("comparison_rows")
    if not isinstance(raw_rows, list):
        raw_rows = []

    comparison_rows = []
    for idx, r in enumerate(raw_rows[:8]):
        if not isinstance(r, dict):
            continue
        try:
            p_a = max(1, int(r.get("page_a") or 1))
        except (TypeError, ValueError):
            p_a = 1
        try:
            p_b = max(1, int(r.get("page_b") or 1))
        except (TypeError, ValueError):
            p_b = 1

        comparison_rows.append(
            {
                "id": str(r.get("id") or f"row-{idx + 1}"),
                "dimension": str(r.get("dimension") or f"Dimension {idx + 1}").strip(),
                "item_a_summary": str(r.get("item_a_summary") or "").strip(),
                "doc_a": str(r.get("doc_a") or "").strip(),
                "page_a": p_a,
                "item_b_summary": str(r.get("item_b_summary") or "").strip(),
                "doc_b": str(r.get("doc_b") or "").strip(),
                "page_b": p_b,
                "synthesis": str(r.get("synthesis") or "").strip(),
            }
        )

    raw_evidence = raw.get("evidence_items")
    if not isinstance(raw_evidence, list):
        raw_evidence = []

    evidence_items = []
    for idx, ev in enumerate(raw_evidence[:12]):
        if not isinstance(ev, dict):
            continue
        try:
            pg = max(1, int(ev.get("page_number") or 1))
        except (TypeError, ValueError):
            pg = 1
        stance = str(ev.get("stance") or "supporting").strip().lower()
        if stance not in ("supporting", "contrasting", "nuance"):
            stance = "supporting"

        evidence_items.append(
            {
                "id": str(ev.get("id") or f"ev-{idx + 1}"),
                "claim": str(ev.get("claim") or "").strip(),
                "quote": str(ev.get("quote") or "").strip(),
                "document_title": str(ev.get("document_title") or "").strip(),
                "page_number": pg,
                "stance": stance,
            }
        )

    return {
        "title": title,
        "overview": overview,
        "comparison_rows": comparison_rows,
        "evidence_items": evidence_items,
    }


def generate_comparative_analysis(
    user_id: str,
    document_id: str,
    query: str,
    target_a: str = "",
    target_b: str = "",
    language: str = "auto",
    scope: str = "all",
) -> dict:
    clean_query = query.strip()
    if not clean_query:
        raise ValueError("Comparison topic or question cannot be empty.")

    clean_scope = "single" if scope == "single" else "all"
    side_a = target_a.strip()
    side_b = target_b.strip()

    collected_chunks: list[dict] = []

    if clean_scope == "all" and (side_a or side_b):
        doc_a_id = _match_user_document_by_name(user_id, side_a) if side_a else None
        doc_b_id = _match_user_document_by_name(user_id, side_b) if side_b else None

        if side_a:
            chunks_a = retrieve_hybrid_context(
                user_id=user_id,
                document_id=doc_a_id or document_id,
                question=clean_query if doc_a_id else f"{clean_query} {side_a}",
                match_count=8,
                scope="single" if doc_a_id else "all",
            )
            collected_chunks.extend(chunks_a)

        if side_b:
            chunks_b = retrieve_hybrid_context(
                user_id=user_id,
                document_id=doc_b_id or document_id,
                question=clean_query if doc_b_id else f"{clean_query} {side_b}",
                match_count=8,
                scope="single" if doc_b_id else "all",
            )
            collected_chunks.extend(chunks_b)

    if not collected_chunks:
        search_prompt = " ".join([clean_query, side_a, side_b]).strip()
        collected_chunks = retrieve_hybrid_context(
            user_id=user_id,
            document_id=document_id,
            question=search_prompt,
            match_count=16 if clean_scope == "all" else 12,
            scope=clean_scope,
        )

    chunks = _interleave_by_document(
        collected_chunks,
        limit=16 if clean_scope == "all" else 12,
    )
    if not chunks:
        raise ValueError("No indexed content found in the selected scope.")

    context_text = "\n\n---\n\n".join(
        [
            f"[Document: {c['document_title']} | Page: {c['page_number']}]\n{c['content'][:950]}"
            for c in chunks
        ]
    )

    lang_rule = LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS["auto"])
    focus_sides = ""
    if side_a or side_b:
        focus_sides = (
            f"Side A focus: '{side_a or 'First aspect/source'}' | "
            f"Side B focus: '{side_b or 'Second aspect/source'}'."
        )

    prompt = f"""
You are a rigorous research analyst creating a structured Comparative Analysis and Evidence Matrix grounded strictly in the provided excerpts.
Topic / Question: "{clean_query}"
{focus_sides}
Language requirement: {lang_rule}

Return ONLY a valid JSON object matching this exact schema (no markdown fences, no extra text):
{{
  "title": "Concise title of the comparison",
  "overview": "2-3 sentence analytical overview of the comparison",
  "comparison_rows": [
    {{
      "id": "row-1",
      "dimension": "Comparison criterion / theme",
      "item_a_summary": "Key point or position for Side A / first source",
      "doc_a": "Exact document title from excerpt",
      "page_a": 12,
      "item_b_summary": "Key point or position for Side B / second source",
      "doc_b": "Exact document title from excerpt",
      "page_b": 24,
      "synthesis": "Brief comparative takeaway or distinction"
    }}
  ],
  "evidence_items": [
    {{
      "id": "ev-1",
      "claim": "Specific analytical claim or finding",
      "quote": "Short faithful excerpt or faithful summary from the source text",
      "document_title": "Exact document title from excerpt",
      "page_number": 12,
      "stance": "supporting"
    }}
  ]
}}

Rules:
- Generate 3 to 6 comparison_rows and 4 to 8 evidence_items.
- Every page_a, page_b, and page_number MUST be a valid integer from the excerpts.
- When two sources are provided in the excerpts, balance both sources across comparison_rows and evidence_items.
- Allowed stance values: "supporting", "contrasting", "nuance".

Excerpts:
{context_text}
"""

    api_key = getattr(settings, "GEMINI_API_KEY", None) or os.getenv("GEMINI_API_KEY")
    from app.services.foliomind_ai import client

    last_error = None
    parsed = None
    for model_name in get_candidate_models():
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.2,
                    response_mime_type="application/json",
                ),
            )
            raw_text = (response.text or "").strip()
            raw_text = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text, flags=re.DOTALL).strip()
            parsed = json.loads(raw_text)
            break
        except Exception as exc:
            last_error = exc
            continue

    if not parsed or not isinstance(parsed, dict):
        raise RuntimeError(f"Failed to generate comparative analysis: {last_error}")

    return _normalize_comparison(parsed, clean_query)
