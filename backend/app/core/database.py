import psycopg
from psycopg.rows import dict_row
from app.core.config import settings

def get_db_connection():
    return psycopg.connect(
        settings.DATABASE_URL,
        row_factory=dict_row,
        prepare_threshold=None
    )