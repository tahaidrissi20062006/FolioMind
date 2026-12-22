import logging
from app.core.database import get_db_connection

logger = logging.getLogger(__name__)
ALLOWED_FOLDER_COLORS = {"violet", "cyan", "emerald", "amber", "rose", "indigo"}


def ensure_workspace_org_schema() -> None:
    """Idempotently add folders and chat_sessions tables/columns to existing databases."""
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS folders (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        name TEXT NOT NULL,
                        color VARCHAR(24) NOT NULL DEFAULT 'violet',
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    """
                )
                cur.execute(
                    "CREATE INDEX IF NOT EXISTS idx_folders_user_id ON folders(user_id, created_at ASC);"
                )
                cur.execute(
                    """
                    ALTER TABLE documents
                    ADD COLUMN IF NOT EXISTS folder_id UUID REFERENCES folders(id) ON DELETE SET NULL;
                    """
                )
                cur.execute(
                    "CREATE INDEX IF NOT EXISTS idx_documents_folder_id ON documents(folder_id);"
                )
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS chat_sessions (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
                        title TEXT NOT NULL DEFAULT 'Main Session',
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    """
                )
                cur.execute(
                    """
                    CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_doc
                    ON chat_sessions(user_id, document_id, updated_at DESC);
                    """
                )
                cur.execute(
                    """
                    ALTER TABLE chat_messages
                    ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES chat_sessions(id) ON DELETE CASCADE;
                    """
                )
                cur.execute(
                    "CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id ON chat_messages(session_id, id);"
                )
            conn.commit()
    except Exception:
        logger.exception("Failed to ensure workspace_org schema on database.")
        raise


def _verify_document_owner(cur, user_id: str, document_id: str) -> None:
    cur.execute(
        "SELECT id FROM documents WHERE id = %s::uuid AND user_id = %s::uuid;",
        (document_id, user_id),
    )
    if not cur.fetchone():
        raise LookupError("Document not found.")


# ==================== FOLDERS ====================

def list_folders(user_id: str) -> list[dict]:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT f.id, f.name, f.color, f.created_at,
                       COUNT(d.id)::int AS document_count
                FROM folders f
                LEFT JOIN documents d ON d.folder_id = f.id AND d.user_id = f.user_id
                WHERE f.user_id = %s::uuid
                GROUP BY f.id
                ORDER BY f.created_at ASC;
                """,
                (user_id,),
            )
            rows = cur.fetchall()
            for r in rows:
                r["id"] = str(r["id"])
                r["created_at"] = r["created_at"].isoformat()
            return rows


def create_folder(user_id: str, name: str, color: str = "violet") -> dict:
    clean_name = name.strip()[:80]
    if not clean_name:
        raise ValueError("Folder name cannot be empty.")
    safe_color = color if color in ALLOWED_FOLDER_COLORS else "violet"

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO folders (user_id, name, color)
                VALUES (%s::uuid, %s, %s)
                RETURNING id, name, color, created_at;
                """,
                (user_id, clean_name, safe_color),
            )
            row = cur.fetchone()
        conn.commit()

    row["id"] = str(row["id"])
    row["document_count"] = 0
    row["created_at"] = row["created_at"].isoformat()
    return row


def update_folder(user_id: str, folder_id: str, name: str | None = None, color: str | None = None) -> dict:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, name, color, created_at FROM folders WHERE id = %s::uuid AND user_id = %s::uuid;",
                (folder_id, user_id),
            )
            existing = cur.fetchone()
            if not existing:
                raise LookupError("Folder not found.")

            new_name = name.strip()[:80] if name and name.strip() else existing["name"]
            new_color = color if color in ALLOWED_FOLDER_COLORS else existing["color"]

            cur.execute(
                """
                UPDATE folders
                SET name = %s, color = %s
                WHERE id = %s::uuid AND user_id = %s::uuid
                RETURNING id, name, color, created_at,
                          (SELECT COUNT(*)::int FROM documents d
                           WHERE d.folder_id = folders.id AND d.user_id = folders.user_id) AS document_count;
                """,
                (new_name, new_color, folder_id, user_id),
            )
            updated = cur.fetchone()
        conn.commit()

    updated["id"] = str(updated["id"])
    updated["created_at"] = updated["created_at"].isoformat()
    return updated


def delete_folder(user_id: str, folder_id: str) -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM folders WHERE id = %s::uuid AND user_id = %s::uuid;",
                (folder_id, user_id),
            )
        conn.commit()


def assign_document_folder(user_id: str, document_id: str, folder_id: str | None) -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if folder_id:
                cur.execute(
                    "SELECT id FROM folders WHERE id = %s::uuid AND user_id = %s::uuid;",
                    (folder_id, user_id),
                )
                if not cur.fetchone():
                    raise LookupError("Target folder not found.")

            cur.execute(
                """
                UPDATE documents
                SET folder_id = %s::uuid
                WHERE id = %s::uuid AND user_id = %s::uuid
                RETURNING id;
                """,
                (folder_id, document_id, user_id),
            )
            if not cur.fetchone():
                raise LookupError("Document not found.")
        conn.commit()


# ==================== MULTI-SESSION CHATS ====================

def _serialize_session(row: dict) -> dict:
    return {
        "id": str(row["id"]),
        "document_id": str(row["document_id"]) if row.get("document_id") else None,
        "title": row["title"],
        "message_count": int(row.get("message_count", 0) or 0),
        "created_at": row["created_at"].isoformat(),
        "updated_at": row["updated_at"].isoformat(),
    }


def list_or_init_sessions(user_id: str, document_id: str | None) -> list[dict]:
    """List sessions for a document (or General AI if document_id is None), auto-migrating legacy messages."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if document_id:
                _verify_document_owner(cur, user_id, document_id)
                cur.execute(
                    """
                    SELECT s.id, s.document_id, s.title, s.created_at, s.updated_at,
                           COUNT(m.id)::int AS message_count
                    FROM chat_sessions s
                    LEFT JOIN chat_messages m ON m.session_id = s.id
                    WHERE s.user_id = %s::uuid AND s.document_id = %s::uuid
                    GROUP BY s.id
                    ORDER BY s.updated_at DESC, s.created_at DESC;
                    """,
                    (user_id, document_id),
                )
            else:
                cur.execute(
                    """
                    SELECT s.id, s.document_id, s.title, s.created_at, s.updated_at,
                           COUNT(m.id)::int AS message_count
                    FROM chat_sessions s
                    LEFT JOIN chat_messages m ON m.session_id = s.id
                    WHERE s.user_id = %s::uuid AND s.document_id IS NULL
                    GROUP BY s.id
                    ORDER BY s.updated_at DESC, s.created_at DESC;
                    """,
                    (user_id,),
                )
            sessions = cur.fetchall()

            if not sessions:
                cur.execute(
                    """
                    INSERT INTO chat_sessions (user_id, document_id, title)
                    VALUES (%s::uuid, %s::uuid, 'Session 1')
                    RETURNING id, document_id, title, created_at, updated_at;
                    """,
                    (user_id, document_id),
                )
                default_sess = cur.fetchone()
                sess_id = default_sess["id"]

                if document_id:
                    cur.execute(
                        """
                        UPDATE chat_messages
                        SET session_id = %s::uuid
                        WHERE user_id = %s::uuid AND document_id = %s::uuid AND session_id IS NULL;
                        """,
                        (sess_id, user_id, document_id),
                    )
                else:
                    cur.execute(
                        """
                        UPDATE chat_messages
                        SET session_id = %s::uuid
                        WHERE user_id = %s::uuid AND document_id IS NULL AND session_id IS NULL;
                        """,
                        (sess_id, user_id),
                    )
                migrated_count = max(0, cur.rowcount or 0)
                conn.commit()
                default_sess["message_count"] = migrated_count
                return [_serialize_session(default_sess)]

            return [_serialize_session(s) for s in sessions]


def create_session(user_id: str, document_id: str | None, title: str | None = None) -> dict:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if document_id:
                _verify_document_owner(cur, user_id, document_id)

            if not title or not title.strip():
                if document_id:
                    cur.execute(
                        "SELECT COUNT(*)::int AS cnt FROM chat_sessions WHERE user_id = %s::uuid AND document_id = %s::uuid;",
                        (user_id, document_id),
                    )
                else:
                    cur.execute(
                        "SELECT COUNT(*)::int AS cnt FROM chat_sessions WHERE user_id = %s::uuid AND document_id IS NULL;",
                        (user_id,),
                    )
                cnt = cur.fetchone()["cnt"]
                clean_title = f"Session {cnt + 1}"
            else:
                clean_title = title.strip()[:100]

            cur.execute(
                """
                INSERT INTO chat_sessions (user_id, document_id, title)
                VALUES (%s::uuid, %s::uuid, %s)
                RETURNING id, document_id, title, created_at, updated_at;
                """,
                (user_id, document_id, clean_title),
            )
            row = cur.fetchone()
        conn.commit()

    row["message_count"] = 0
    return _serialize_session(row)


def rename_session(user_id: str, session_id: str, title: str) -> dict:
    clean_title = title.strip()[:100]
    if not clean_title:
        raise ValueError("Session title cannot be empty.")

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE chat_sessions
                SET title = %s, updated_at = NOW()
                WHERE id = %s::uuid AND user_id = %s::uuid
                RETURNING id, document_id, title, created_at, updated_at,
                          (SELECT COUNT(*)::int FROM chat_messages m WHERE m.session_id = chat_sessions.id) AS message_count;
                """,
                (clean_title, session_id, user_id),
            )
            row = cur.fetchone()
            if not row:
                raise LookupError("Session not found.")
        conn.commit()

    return _serialize_session(row)


def delete_session(user_id: str, session_id: str) -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM chat_sessions WHERE id = %s::uuid AND user_id = %s::uuid;",
                (session_id, user_id),
            )
        conn.commit()


def get_session_messages(user_id: str, session_id: str) -> list[dict]:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM chat_sessions WHERE id = %s::uuid AND user_id = %s::uuid;",
                (session_id, user_id),
            )
            if not cur.fetchone():
                raise LookupError("Session not found.")

            cur.execute(
                """
                SELECT role, text, sources, followups, model_used, response_time
                FROM chat_messages
                WHERE user_id = %s::uuid AND session_id = %s::uuid
                ORDER BY id ASC;
                """,
                (user_id, session_id),
            )
            rows = cur.fetchall()

    return [
        {
            "role": r["role"],
            "text": r["text"],
            "sources": r["sources"] or [],
            "followups": r["followups"] or [],
            "modelUsed": r["model_used"],
            "responseTime": r["response_time"],
        }
        for r in rows
    ]


def clear_session_messages(user_id: str, session_id: str) -> None:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM chat_messages WHERE user_id = %s::uuid AND session_id = %s::uuid;",
                (session_id, user_id),
            )
        conn.commit()