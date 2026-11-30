import json
import re
from google.genai import types
from app.core.database import get_db_connection
from app.services.gemini_client import client, get_candidate_models
from app.services.retrieval_service import retrieve_hybrid_context

LANGUAGE_INSTRUCTIONS = {
    "en": "Respond strictly in English. For single-document mode use [p. 42]; for multi-document mode use [Document Title | p. 42].",
    "fr": "Respond strictly in French. For single-document mode use [p. 42]; for multi-document mode use [Document Title | p. 42].",
    "ar": "Respond strictly in Arabic. For single-document mode use [ص: 42]; for multi-document mode use [اسم المستند | ص: 42].",
    "auto": "Respond in the exact same language as the user's question. Use [ص: 42] (or [اسم المستند | ص: 42] in multi-document mode) for Arabic, and [p. 42] (or [Document Title | p. 42] in multi-document mode) for English/French.",
}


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