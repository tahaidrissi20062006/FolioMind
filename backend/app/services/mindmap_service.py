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


def ensure_mindmap_schema() -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS document_mindmaps (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    scope VARCHAR(20) NOT NULL DEFAULT 'single',
                    topic TEXT NOT NULL DEFAULT '',
                    language VARCHAR(10) NOT NULL DEFAULT 'auto',
                    tree_json JSONB NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    UNIQUE (user_id, document_id, scope)
                );
                """
            )
        conn.commit()


def get_saved_mindmap(user_id: str, document_id: str, scope: str = "single") -> dict | None:
    clean_scope = "all" if scope == "all" else "single"
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT tree_json, topic, language, created_at
                FROM document_mindmaps
                WHERE user_id = %s::uuid AND document_id = %s::uuid AND scope = %s;
                """,
                (user_id, document_id, clean_scope),
            )
            row = cur.fetchone()
    if not row:
        return None
    tree = row["tree_json"]
    if isinstance(tree, str):
        tree = json.loads(tree)
    return {
        "tree": tree,
        "topic": row["topic"],
        "language": row["language"],
        "created_at": row["created_at"].isoformat() if row.get("created_at") else None,
    }


def _collect_context_chunks(
    user_id: str,
    document_id: str,
    scope: str,
    topic: str,
) -> list[dict]:
    if topic.strip():
        return retrieve_hybrid_context(
            user_id=user_id,
            document_id=document_id,
            question=topic.strip(),
            match_count=14 if scope == "all" else 12,
            scope=scope,
        )

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if scope == "all":
                cur.execute(
                    """
                    SELECT c.document_id, d.title AS document_title, c.page_number, c.content
                    FROM document_chunks c
                    JOIN documents d ON d.id = c.document_id
                    WHERE d.user_id = %s::uuid
                    ORDER BY d.created_at DESC, c.page_number ASC, c.id ASC;
                    """,
                    (user_id,),
                )
            else:
                cur.execute(
                    """
                    SELECT c.document_id, d.title AS document_title, c.page_number, c.content
                    FROM document_chunks c
                    JOIN documents d ON d.id = c.document_id
                    WHERE d.user_id = %s::uuid AND c.document_id = %s::uuid
                    ORDER BY c.page_number ASC, c.id ASC;
                    """,
                    (user_id, document_id),
                )
            rows = cur.fetchall()

    if not rows:
        return []

    target_samples = 20 if scope == "all" else 16
    step = max(1, len(rows) // target_samples)
    return rows[::step][:target_samples]


def _normalize_tree(raw: dict, fallback_title: str) -> dict:
    palette = ["violet", "cyan", "emerald", "amber", "rose", "indigo"]
    root_title = str(raw.get("title") or fallback_title).strip()
    root_summary = str(raw.get("summary") or "").strip()

    raw_branches = raw.get("branches")
    if not isinstance(raw_branches, list):
        raw_branches = []

    branches = []
    for idx, b in enumerate(raw_branches[:7]):
        if not isinstance(b, dict):
            continue
        b_id = str(b.get("id") or f"b-{idx + 1}")
        b_title = str(b.get("title") or f"Branch {idx + 1}").strip()
        b_summary = str(b.get("summary") or "").strip()
        try:
            b_page = max(1, int(b.get("page_number") or 1))
        except (TypeError, ValueError):
            b_page = 1
        b_doc = str(b.get("document_title") or fallback_title).strip()
        b_color = str(b.get("color") or "").strip().lower()
        if b_color not in palette:
            b_color = palette[idx % len(palette)]

        raw_children = b.get("children")
        if not isinstance(raw_children, list):
            raw_children = []

        children = []
        for c_idx, c in enumerate(raw_children[:5]):
            if not isinstance(c, dict):
                continue
            try:
                c_page = max(1, int(c.get("page_number") or b_page))
            except (TypeError, ValueError):
                c_page = b_page
            children.append(
                {
                    "id": str(c.get("id") or f"{b_id}-c{c_idx + 1}"),
                    "title": str(c.get("title") or f"Subtopic {c_idx + 1}").strip(),
                    "summary": str(c.get("summary") or "").strip(),
                    "page_number": c_page,
                    "document_title": str(c.get("document_title") or b_doc).strip(),
                }
            )

        branches.append(
            {
                "id": b_id,
                "title": b_title,
                "summary": b_summary,
                "page_number": b_page,
                "document_title": b_doc,
                "color": b_color,
                "children": children,
            }
        )

    return {
        "title": root_title,
        "summary": root_summary,
        "branches": branches,
    }


def generate_document_mindmap(
    user_id: str,
    document_id: str,
    language: str = "auto",
    scope: str = "single",
    topic: str = "",
) -> dict:
    clean_scope = "all" if scope == "all" else "single"
    chunks = _collect_context_chunks(user_id, document_id, clean_scope, topic)
    if not chunks:
        raise ValueError("No indexed content found to build a mind map.")

    fallback_title = (
        "Knowledge Vault"
        if clean_scope == "all"
        else str(chunks[0].get("document_title") or "Document")
    )

    context_text = "\n\n---\n\n".join(
        [
            f"[Document: {c['document_title']} | Page: {c['page_number']}]\n{c['content'][:950]}"
            for c in chunks
        ]
    )

    lang_rule = LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS["auto"])
    focus_instruction = (
        f"Focus the mind map specifically on the topic: '{topic.strip()}'."
        if topic.strip()
        else "Cover the core architecture, main themes, arguments, and chapters across the document(s)."
    )

    prompt = f"""
You are an expert knowledge architect building an interactive visual Mind Map from verified document excerpts.
{focus_instruction}
Language requirement: {lang_rule}

Return ONLY a valid JSON object matching this exact schema (no markdown fences, no commentary):
{{
  "title": "Concise central root title",
  "summary": "2-sentence executive synthesis of the root topic",
  "branches": [
    {{
      "id": "b1",
      "title": "Main Theme / Chapter Title (max 6 words)",
      "summary": "Clear 1-2 sentence explanation grounded in the excerpts",
      "page_number": 12,
      "document_title": "Exact document title from excerpt",
      "color": "violet",
      "children": [
        {{
          "id": "b1-1",
          "title": "Key Sub-concept / Detail (max 6 words)",
          "summary": "Concise explanation of this sub-node",
          "page_number": 14,
          "document_title": "Exact document title from excerpt"
        }}
      ]
    }}
  ]
}}

Rules:
- Generate between 4 and 6 main branches, and 2 to 4 children per branch.
- Every page_number MUST be an accurate integer page number taken from the excerpts below.
- Allowed colors: "violet", "cyan", "emerald", "amber", "rose", "indigo".

Excerpts:
{context_text}
"""

    api_key = getattr(settings, "GEMINI_API_KEY", None) or os.getenv("GEMINI_API_KEY")
    from app.services.foliomind_ai import client

    last_error = None
    parsed_json = None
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
            parsed_json = json.loads(raw_text)
            break
        except Exception as exc:
            last_error = exc
            continue

    if not parsed_json or not isinstance(parsed_json, dict):
        raise RuntimeError(f"Failed to generate mind map: {last_error}")

    normalized = _normalize_tree(parsed_json, fallback_title)

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO document_mindmaps (user_id, document_id, scope, topic, language, tree_json, created_at)
                VALUES (%s::uuid, %s::uuid, %s, %s, %s, %s::jsonb, NOW())
                ON CONFLICT (user_id, document_id, scope)
                DO UPDATE SET
                    topic = EXCLUDED.topic,
                    language = EXCLUDED.language,
                    tree_json = EXCLUDED.tree_json,
                    created_at = NOW()
                RETURNING created_at;
                """,
                (
                    user_id,
                    document_id,
                    clean_scope,
                    topic.strip(),
                    language,
                    json.dumps(normalized, ensure_ascii=False),
                ),
            )
            saved_row = cur.fetchone()
        conn.commit()

    return {
        "tree": normalized,
        "topic": topic.strip(),
        "language": language,
        "created_at": saved_row["created_at"].isoformat() if saved_row else None,
    }
