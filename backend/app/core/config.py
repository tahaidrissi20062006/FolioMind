from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    GEMINI_API_KEY: str = ""
    DATABASE_URL: str
    UPLOAD_DIR: str = "storage/pdfs"

    # Custom GlobalAI Engine Configuration
    FOLIOMIND_AI_BASE_URL: str = "http://localhost:8000/v1"
    FOLIOMIND_AI_API_KEY: str = ""
    FOLIOMIND_AI_MODEL: str = "foliomind-ai"

    # Security & Auth
    JWT_SECRET_KEY: str = "change-this-secret-key-in-production-foliomind-2026"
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

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
