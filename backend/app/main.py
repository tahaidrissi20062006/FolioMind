import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.api.auth_routes import router as auth_router
from app.api.routes import router
from app.core.config import settings
from app.core.database import run_migrations
from app.core.limiter import limiter
from app.services.mindmap_service import ensure_mindmap_schema
from app.services.notes_service import ensure_notes_schema
from app.services.workspace_org import ensure_workspace_org_schema

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    run_migrations()
    ensure_workspace_org_schema()
    ensure_mindmap_schema()
    ensure_notes_schema()
    logger.info("Startup schema checks completed successfully.")
    yield


app = FastAPI(
    title="FolioMind AI API",
    description="Secure Multi-Tenant Multimodal Hybrid RAG Engine",
    version="2.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

raw_origins = (
    os.getenv("CORS_ORIGINS")
    or settings.CORS_ORIGINS
    or "http://localhost:5173,http://localhost:3000"
)
allowed_origins = [
    o.strip().rstrip("/")
    for o in raw_origins.split(",")
    if o.strip() and o.strip() != "*"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api")
app.include_router(router, prefix="/api")


@app.api_route("/health", methods=["GET", "HEAD"])
def health_check():
    return {"status": "ok", "service": "FolioMind AI", "version": "2.0.0"}