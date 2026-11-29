from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    GEMINI_API_KEY: str
    DATABASE_URL: str
    UPLOAD_DIR: str = "storage/pdfs"

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()