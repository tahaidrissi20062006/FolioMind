import json
import os
import re
from google import genai
from google.genai import types
from app.core.config import settings
from app.services.foliomind_ai import get_candidate_models
from app.services.retrieval_service import retrieve_hybrid_context
from app.services.study_service import LANGUAGE_INSTRUCTIONS


def _normalize_report(raw: dict, topic: str) -> dict:
    title = str(raw.get("title") or topic).strip()
    abstract = str(raw.get("abstract") or "").strip()
    conclusion = str(raw.get("conclusion") or "").strip()

    raw_sections = raw.get("sections")
    if not isinstance(raw_sections, list):
        raw_sections = []

    sections = []
    for idx, sec in enumerate(raw_sections[:8]):
        if not isinstance(sec, dict):
            continue
        raw_cites = sec.get("citations")
        if not isinstance(raw_cites, list):
            raw_cites = []

        citations = []
        for c in raw_cites[:5]:
            if not isinstance(c, dict):
                continue
            try:
                pg = max(1, int(c.get("page_number") or 1))
            except (TypeError, ValueError):
                pg = 1
            doc_t = str(c.get("document_title") or "").strip()
            if doc_t:
                citations.append({"document_title": doc_t, "page_number": pg})

        sections.append(
            {
                "id": str(sec.get("id") or f"sec-{idx + 1}"),
                "heading": str(sec.get("heading") or f"Section {idx + 1}").strip(),
                "content": str(sec.get("content") or "").strip(),
                "citations": citations,
            }
        )

    raw_refs = raw.get("references")
    if not isinstance(raw_refs, list):
        raw_refs = []

    references = []
    seen_refs: set[tuple[str, int]] = set()
    for r in raw_refs[:15]:
        if not isinstance(r, dict):
            continue
        try:
            pg = max(1, int(r.get("page_number") or 1))
        except (TypeError, ValueError):
            pg = 1
        doc_t = str(r.get("document_title") or "").strip()
        note = str(r.get("note") or "").strip()
        if doc_t and (doc_t, pg) not in seen_refs:
            seen_refs.add((doc_t, pg))
            references.append(
                {
                    "document_title": doc_t,
                    "page_number": pg,
                    "note": note,
                }
            )

    return {
        "title": title,
        "abstract": abstract,
        "sections": sections,
        "conclusion": conclusion,
        "references": references,
    }


def generate_research_report(
    user_id: str,
    document_id: str,
    topic: str,
    report_style: str = "academic",
    language: str = "auto",
    scope: str = "all",
) -> dict:
    clean_topic = topic.strip()
    if not clean_topic:
        raise ValueError("Research report topic cannot be empty.")

    clean_scope = "single" if scope == "single" else "all"
    chunks = retrieve_hybrid_context(
        user_id=user_id,
        document_id=document_id,
        question=clean_topic,
        match_count=18 if clean_scope == "all" else 14,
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
    style_hint = {
        "academic": "Rigorous academic research paper with analytical depth, clear transitions, and scholarly tone.",
        "executive": "Concise, high-impact executive brief focused on key findings, implications, and structured takeaways.",
        "literature": "Comprehensive literature synthesis organizing themes, evidence, and scholarly perspectives across sources.",
    }.get(report_style, "Rigorous academic research report.")

    prompt = f"""
You are an expert research writer authoring a structured, page-cited report grounded strictly in the provided excerpts.
Research Topic: "{clean_topic}"
Style Requirement: {style_hint}
Language Requirement: {lang_rule}

Return ONLY a valid JSON object matching this exact schema (no markdown fences, no extra text):
{{
  "title": "Formal title of the research report",
  "abstract": "1 paragraph executive abstract summarizing the scope, methodology, and main findings",
  "sections": [
    {{
      "id": "sec-1",
      "heading": "Section heading",
      "content": "Detailed, well-written analytical paragraphs grounded in the excerpts",
      "citations": [
        {{
          "document_title": "Exact document title from excerpt",
          "page_number": 12
        }}
      ]
    }}
  ],
  "conclusion": "Synthesizing concluding paragraph",
  "references": [
    {{
      "document_title": "Exact document title from excerpt",
      "page_number": 12,
      "note": "Brief description of what this page establishes"
    }}
  ]
}}

Rules:
- Generate 3 to 5 rich sections.
- Every page_number MUST be an integer present in the provided excerpts.
- Use exact document_title values from the excerpts.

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
                    temperature=0.25,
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
        raise RuntimeError(f"Failed to generate research report: {last_error}")

    return _normalize_report(parsed, clean_topic)
