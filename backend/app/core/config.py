import logging
import os
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

_DEFAULT_JWT_SECRET = "change-this-secret-key-in-production-foliomind-2026"


def _is_production_runtime() -> bool:
    env_name = (os.getenv("ENVIRONMENT") or os.getenv("APP_ENV") or "").strip().lower()
    return bool(
        env_name in ("prod", "production")
        or os.getenv("RENDER")
        or os.getenv("RENDER_SERVICE_ID")
        or os.getenv("SPACE_ID")
    )


class Settings(BaseSettings):
    GEMINI_API_KEY: str = ""
    DATABASE_URL: str
    UPLOAD_DIR: str = "storage/pdfs"

    # Custom GlobalAI Engine Configuration
    FOLIOMIND_AI_BASE_URL: str = "http://localhost:8000/v1"
    FOLIOMIND_AI_API_KEY: str = ""
    FOLIOMIND_AI_MODEL: str = "foliomind-ai"

    # Security & Auth
    JWT_SECRET_KEY: str = _DEFAULT_JWT_SECRET
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Supabase Cloud Storage (Optional: falls back to local disk if empty)
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "foliomind-pdfs"

    # Production & Limits
    CORS_ORIGINS: str = "*"
    MAX_UPLOAD_MB: int = 200
    MAX_OCR_PAGES: int = 80

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @model_validator(mode="after")
    def validate_jwt_secret(self) -> "Settings":
        secret = (self.JWT_SECRET_KEY or "").strip()
        is_weak = not secret or secret == _DEFAULT_JWT_SECRET or len(secret) < 32
        if is_weak:
            if _is_production_runtime():
                raise ValueError(
                    "JWT_SECRET_KEY must be set to a strong secret (at least 32 characters) in production."
                )
            logger.warning(
                "Using default or short JWT_SECRET_KEY. Set a strong 32+ char secret before deploying."
            )
        return self


settings = Settings()