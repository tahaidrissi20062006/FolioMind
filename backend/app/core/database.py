import atexit
import logging
import threading
import psycopg
from psycopg.rows import dict_row
from app.core.config import settings

logger = logging.getLogger(__name__)

try:
    from psycopg_pool import ConnectionPool
except ImportError:
    ConnectionPool = None  # type: ignore[assignment]

_pool_lock = threading.Lock()
_pool = None


def _get_pool():
    global _pool
    if ConnectionPool is None:
        return None
    if _pool is not None:
        return _pool
    with _pool_lock:
        if _pool is None:
            _pool = ConnectionPool(
                conninfo=settings.DATABASE_URL,
                min_size=1,
                max_size=10,
                timeout=10.0,
                kwargs={
                    "row_factory": dict_row,
                    "prepare_threshold": None,
                    "connect_timeout": 10,
                },
                open=True,
            )
            atexit.register(_close_pool)
    return _pool


def _close_pool() -> None:
    global _pool
    if _pool is not None:
        try:
            _pool.close()
        except Exception as exc:
            logger.warning("Error closing database pool: %s", exc)
        _pool = None


def get_db_connection():
    pool = _get_pool()
    if pool is not None:
        return pool.connection()
    return psycopg.connect(
        settings.DATABASE_URL,
        row_factory=dict_row,
        prepare_threshold=None,
        connect_timeout=10,
    )


def run_migrations():
    """Idempotent schema migration for existing Docker PostgreSQL volumes."""
    migration_sql = """
    CREATE EXTENSION IF NOT EXISTS vector;
    CREATE EXTENSION IF NOT EXISTS pgcrypto;

    CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

    ALTER TABLE documents
        ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;

    CREATE INDEX IF NOT EXISTS idx_documents_user_id ON documents(user_id, created_at DESC);

    ALTER TABLE chat_messages
        ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;

    ALTER TABLE chat_messages
        ALTER COLUMN document_id DROP NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_chat_messages_user_doc ON chat_messages(user_id, document_id, id);
    """
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(migration_sql)
        conn.commit()