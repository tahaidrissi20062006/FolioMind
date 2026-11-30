from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    GEMINI_API_KEY: str
    DATABASE_URL: str
    UPLOAD_DIR: str = "storage/pdfs"

    # Security & Auth
    JWT_SECRET_KEY: str = "change-this-secret-key-in-production-foliomind-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Production & Limits
    CORS_ORIGINS: str = "*"
    MAX_UPLOAD_MB: int = 100

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()