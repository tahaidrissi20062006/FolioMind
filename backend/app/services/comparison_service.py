import json
import os
import re
from google import genai
from google.genai import types
from app.core.config import settings
from app.services.gemini_client import get_candidate_models
from app.services.retrieval_service import retrieve_hybrid_context
from app.services.study_service import LANGUAGE_INSTRUCTIONS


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
    search_prompt = " ".join([clean_query, target_a.strip(), target_b.strip()]).strip()

    chunks = retrieve_hybrid_context(
        user_id=user_id,
        document_id=document_id,
        question=search_prompt,
        match_count=16 if clean_scope == "all" else 12,
        scope=clean_scope,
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
    if target_a.strip() or target_b.strip():
        focus_sides = (
            f"Side A focus: '{target_a.strip() or 'First aspect/source'}' | "
            f"Side B focus: '{target_b.strip() or 'Second aspect/source'}'."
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
- Allowed stance values: "supporting", "contrasting", "nuance".

Excerpts:
{context_text}
"""

    api_key = getattr(settings, "GEMINI_API_KEY", None) or os.getenv("GEMINI_API_KEY")
    client = genai.Client(api_key=api_key)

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