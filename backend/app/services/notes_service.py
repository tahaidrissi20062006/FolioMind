from app.core.database import get_db_connection


def ensure_notes_schema() -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS document_notes (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    page_number INT NOT NULL DEFAULT 1,
                    title TEXT NOT NULL DEFAULT '',
                    content TEXT NOT NULL,
                    tag TEXT NOT NULL DEFAULT 'quote',
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                """
            )
            cur.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_document_notes_user_doc
                ON document_notes (user_id, document_id, created_at DESC);
                """
            )
        conn.commit()


def list_user_notes(
    user_id: str,
    document_id: str | None = None,
    scope: str = "all",
) -> list[dict]:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if scope == "single" and document_id:
                cur.execute(
                    """
                    SELECT n.id, n.document_id, d.title AS document_title,
                           n.page_number, n.title, n.content, n.tag, n.created_at
                    FROM document_notes n
                    JOIN documents d ON d.id = n.document_id
                    WHERE n.user_id = %s::uuid AND n.document_id = %s::uuid
                    ORDER BY n.page_number ASC, n.created_at DESC;
                    """,
                    (user_id, document_id),
                )
            else:
                cur.execute(
                    """
                    SELECT n.id, n.document_id, d.title AS document_title,
                           n.page_number, n.title, n.content, n.tag, n.created_at
                    FROM document_notes n
                    JOIN documents d ON d.id = n.document_id
                    WHERE n.user_id = %s::uuid
                    ORDER BY n.created_at DESC;
                    """,
                    (user_id,),
                )
            rows = cur.fetchall()

    result = []
    for r in rows:
        result.append(
            {
                "id": str(r["id"]),
                "document_id": str(r["document_id"]),
                "document_title": r["document_title"],
                "page_number": int(r["page_number"] or 1),
                "title": r["title"] or "",
                "content": r["content"],
                "tag": r["tag"] or "quote",
                "created_at": r["created_at"].isoformat(),
            }
        )
    return result


def create_user_note(
    user_id: str,
    document_id: str,
    page_number: int,
    title: str,
    content: str,
    tag: str = "quote",
) -> dict:
    clean_content = content.strip()[:10000]
    if not clean_content:
        raise ValueError("Note content cannot be empty.")

    clean_tag = tag.strip().lower()
    if clean_tag not in ("quote", "insight", "question", "reference"):
        clean_tag = "quote"

    safe_page = max(1, int(page_number or 1))
    clean_title = title.strip()[:160]

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT title FROM documents WHERE id = %s::uuid AND user_id = %s::uuid;",
                (document_id, user_id),
            )
            doc_row = cur.fetchone()
            if not doc_row:
                raise LookupError("Document not found.")

            cur.execute(
                """
                INSERT INTO document_notes (user_id, document_id, page_number, title, content, tag)
                VALUES (%s::uuid, %s::uuid, %s, %s, %s, %s)
                RETURNING id, document_id, page_number, title, content, tag, created_at;
                """,
                (user_id, document_id, safe_page, clean_title, clean_content, clean_tag),
            )
            row = cur.fetchone()
        conn.commit()

    return {
        "id": str(row["id"]),
        "document_id": str(row["document_id"]),
        "document_title": doc_row["title"],
        "page_number": int(row["page_number"]),
        "title": row["title"],
        "content": row["content"],
        "tag": row["tag"],
        "created_at": row["created_at"].isoformat(),
    }


def delete_user_note(user_id: str, note_id: str) -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                DELETE FROM document_notes
                WHERE id = %s::uuid AND user_id = %s::uuid;
                """,
                (note_id, user_id),
            )
        conn.commit()