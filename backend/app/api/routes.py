import logging
import os
import re
import uuid
from typing import Literal
from urllib.parse import quote
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from app.core.config import settings
from app.core.database import get_db_connection
from app.core.limiter import limiter
from app.core.security import get_current_user
from app.services.comparison_service import generate_comparative_analysis
from app.services.report_service import generate_research_report
from app.services.ingestion import (
    cancel_indexing_job,
    cleanup_cancelled_document,
    get_document_pdf_path,
    get_job_status,
    ingest_pdf_fast,
)
from app.services.mindmap_service import (
    ensure_mindmap_schema,
    generate_document_mindmap,
    get_saved_mindmap,
)
from app.services.rag_service import (
    clear_chat_history,
    generate_document_summary,
    generate_docx_bytes,
    generate_study_kit,
    get_chat_history,
    search_exact_phrases,
    stream_rag_answer,
)
from app.services.url_ingestion import ensure_document_source_columns, ingest_url_fast
from app.services.workspace_org import (
    assign_document_folder,
    clear_session_messages,
    create_folder,
    create_session,
    delete_folder,
    delete_session,
    ensure_workspace_org_schema,
    get_session_messages,
    list_folders,
    list_or_init_sessions,
    rename_session,
    update_folder,
)
from app.services.notes_service import (
    create_user_note,
    delete_user_note,
    ensure_notes_schema,
    list_user_notes,
)
from app.services.pdf_export_service import generate_pdf_bytes

logger = logging.getLogger(__name__)
router = APIRouter()


def _init_route_schemas() -> None:
    for fn in (
        ensure_document_source_columns,
        ensure_workspace_org_schema,
        ensure_mindmap_schema,
        ensure_notes_schema,
    ):
        try:
            fn()
        except Exception as exc:
            logger.warning("Schema initializer %s failed: %s", fn.__name__, exc)


_init_route_schemas()


def _validate_uuid(value: str, label: str = "ID") -> str:
    try:
        return str(uuid.UUID(str(value).strip()))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail=f"Invalid {label} format.")


def _assert_document_owner(document_id: str, user_id: str) -> dict:
    clean_doc_id = _validate_uuid(document_id, "document_id")
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, folder_id, title, total_pages, summary, source_type, source_url, created_at
                FROM documents
                WHERE id = %s::uuid AND user_id = %s::uuid;
                """,
                (clean_doc_id, user_id),
            )
            doc = cur.fetchone()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found or access denied.")
    return doc


def _assert_session_owner(session_id: str, user_id: str) -> str:
    clean_session_id = _validate_uuid(session_id, "session_id")
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id
                FROM chat_sessions
                WHERE id = %s::uuid AND user_id = %s::uuid;
                """,
                (clean_session_id, user_id),
            )
            sess = cur.fetchone()
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found or access denied.")
    return clean_session_id


def _build_content_disposition(raw_filename: str, ext: str, fallback_stem: str) -> str:
    cleaned = re.sub(r"[\r\n\"'\\]+", "_", os.path.basename(raw_filename or "")).strip()
    if not cleaned:
        cleaned = f"{fallback_stem}{ext}"
    if not cleaned.lower().endswith(ext):
        cleaned = f"{cleaned}{ext}"

    safe_ascii = re.sub(r"[^A-Za-z0-9_.-]+", "_", cleaned).strip("_") or f"{fallback_stem}{ext}"
    if not safe_ascii.lower().endswith(ext):
        safe_ascii = f"{safe_ascii}{ext}"

    utf8_encoded = quote(cleaned)
    return f"attachment; filename=\"{safe_ascii}\"; filename*=UTF-8''{utf8_encoded}"


# ==================== FOLDERS ENDPOINTS ====================

class FolderCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    color: str = Field("violet", max_length=30)


class FolderUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    color: str | None = Field(default=None, max_length=30)


class AssignFolderRequest(BaseModel):
    folder_id: str | None = None


@router.get("/folders")
def get_user_folders(current_user: dict = Depends(get_current_user)):
    return list_folders(current_user["id"])


@router.post("/folders")
def create_user_folder(
    req: FolderCreateRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        return create_folder(current_user["id"], req.name, req.color)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))


@router.patch("/folders/{folder_id}")
def update_user_folder(
    folder_id: str,
    req: FolderUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    clean_folder_id = _validate_uuid(folder_id, "folder_id")
    try:
        return update_folder(current_user["id"], clean_folder_id, req.name, req.color)
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))


@router.delete("/folders/{folder_id}")
def delete_user_folder(
    folder_id: str,
    current_user: dict = Depends(get_current_user),
):
    clean_folder_id = _validate_uuid(folder_id, "folder_id")
    delete_folder(current_user["id"], clean_folder_id)
    return {"status": "deleted"}


@router.patch("/documents/{document_id}/folder")
def move_document_to_folder(
    document_id: str,
    req: AssignFolderRequest,
    current_user: dict = Depends(get_current_user),
):
    clean_doc_id = _validate_uuid(document_id, "document_id")
    clean_folder_id = _validate_uuid(req.folder_id, "folder_id") if req.folder_id else None
    try:
        assign_document_folder(current_user["id"], clean_doc_id, clean_folder_id)
        return {"status": "updated", "folder_id": clean_folder_id}
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))


# ==================== MULTI-SESSION CHATS ENDPOINTS ====================

class SessionCreateRequest(BaseModel):
    title: str | None = Field(default=None, max_length=120)


class SessionRenameRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)


@router.get("/documents/{document_id}/sessions")
def get_document_sessions(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    return list_or_init_sessions(current_user["id"], str(doc["id"]))


@router.post("/documents/{document_id}/sessions")
def create_document_session(
    document_id: str,
    req: SessionCreateRequest,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    return create_session(current_user["id"], str(doc["id"]), req.title)


@router.get("/general/sessions")
def get_general_sessions(current_user: dict = Depends(get_current_user)):
    return list_or_init_sessions(current_user["id"], None)


@router.post("/general/sessions")
def create_general_session(
    req: SessionCreateRequest,
    current_user: dict = Depends(get_current_user),
):
    return create_session(current_user["id"], None, req.title)


@router.patch("/sessions/{session_id}")
def rename_chat_session(
    session_id: str,
    req: SessionRenameRequest,
    current_user: dict = Depends(get_current_user),
):
    clean_session_id = _assert_session_owner(session_id, current_user["id"])
    try:
        return rename_session(current_user["id"], clean_session_id, req.title)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))


@router.delete("/sessions/{session_id}")
def delete_chat_session(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    clean_session_id = _assert_session_owner(session_id, current_user["id"])
    delete_session(current_user["id"], clean_session_id)
    return {"status": "deleted"}


@router.get("/sessions/{session_id}/messages")
def list_session_messages(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    clean_session_id = _assert_session_owner(session_id, current_user["id"])
    try:
        return get_session_messages(current_user["id"], clean_session_id)
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))


@router.delete("/sessions/{session_id}/messages")
def wipe_session_messages(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    clean_session_id = _assert_session_owner(session_id, current_user["id"])
    clear_session_messages(current_user["id"], clean_session_id)
    return {"status": "cleared"}


# ==================== MIND MAP ENDPOINTS ====================

class MindMapRequest(BaseModel):
    language: Literal["en", "fr", "ar", "auto"] = "auto"
    scope: Literal["single", "all"] = "single"
    topic: str = Field("", max_length=250)


@router.get("/documents/{document_id}/mindmap")
def fetch_document_mindmap(
    document_id: str,
    scope: Literal["single", "all"] = "single",
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    saved = get_saved_mindmap(current_user["id"], str(doc["id"]), scope)
    return {"mindmap": saved}


@router.post("/documents/{document_id}/mindmap")
@limiter.limit("10/minute")
def build_document_mindmap(
    request: Request,
    document_id: str,
    req: MindMapRequest,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    try:
        result = generate_document_mindmap(
            current_user["id"],
            str(doc["id"]),
            req.language,
            req.scope,
            req.topic,
        )
        return {"mindmap": result}
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        logger.exception("Mind map generation failed")
        raise HTTPException(status_code=500, detail="Failed to generate mind map.")


# ==================== COMPARATIVE ANALYSIS ENDPOINT ====================

class CompareRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    target_a: str = Field("", max_length=200)
    target_b: str = Field("", max_length=200)
    language: Literal["en", "fr", "ar", "auto"] = "auto"
    scope: Literal["single", "all"] = "all"


@router.post("/documents/{document_id}/compare")
@limiter.limit("10/minute")
def compare_vault_concepts(
    request: Request,
    document_id: str,
    req: CompareRequest,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    try:
        result = generate_comparative_analysis(
            current_user["id"],
            str(doc["id"]),
            req.query,
            req.target_a,
            req.target_b,
            req.language,
            req.scope,
        )
        return {"comparison": result}
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        logger.exception("Comparative analysis failed")
        raise HTTPException(status_code=500, detail="Failed to generate comparison.")


# ==================== RESEARCH REPORT BUILDER ENDPOINT ====================

class ReportRequest(BaseModel):
    topic: str = Field(..., min_length=1, max_length=400)
    report_style: str = Field("academic", max_length=40)
    language: Literal["en", "fr", "ar", "auto"] = "auto"
    scope: Literal["single", "all"] = "all"


@router.post("/documents/{document_id}/report")
@limiter.limit("10/minute")
def build_research_report(
    request: Request,
    document_id: str,
    req: ReportRequest,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    try:
        report = generate_research_report(
            current_user["id"],
            str(doc["id"]),
            req.topic,
            req.report_style,
            req.language,
            req.scope,
        )
        return {"report": report}
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        logger.exception("Research report generation failed")
        raise HTTPException(status_code=500, detail="Failed to generate research report.")


# ==================== SMART NOTES & BOOKMARKS ENDPOINTS ====================

class NoteCreateRequest(BaseModel):
    page_number: int = Field(1, ge=1)
    title: str = Field("", max_length=200)
    content: str = Field(..., min_length=1, max_length=10000)
    tag: Literal["quote", "insight", "question", "reference"] = "quote"


@router.get("/documents/{document_id}/notes")
def get_document_notes(
    document_id: str,
    scope: Literal["single", "all"] = "all",
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    return list_user_notes(current_user["id"], str(doc["id"]), scope)


@router.post("/documents/{document_id}/notes")
def add_document_note(
    document_id: str,
    req: NoteCreateRequest,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    try:
        return create_user_note(
            current_user["id"],
            str(doc["id"]),
            req.page_number,
            req.title,
            req.content,
            req.tag,
        )
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))


@router.delete("/notes/{note_id}")
def remove_user_note(
    note_id: str,
    current_user: dict = Depends(get_current_user),
):
    clean_note_id = _validate_uuid(note_id, "note_id")
    delete_user_note(current_user["id"], clean_note_id)
    return {"status": "deleted"}


# ==================== CORE RAG, DOCUMENTS & EXPORT ====================

class ChatRequest(BaseModel):
    document_id: str | None = None
    session_id: str | None = None
    question: str = Field(..., min_length=1, max_length=8000)
    history: list[dict] | None = None
    language: Literal["en", "fr", "ar", "auto"] = "en"
    truncate_from_count: int | None = Field(default=None, ge=0)
    scope: Literal["single", "all", "general"] = "single"


class DocxExportRequest(BaseModel):
    title: str = Field(..., max_length=250)
    content: str = Field(..., max_length=500000)
    filename: str = Field("FolioMind_Export.docx", max_length=180)


@router.post("/export/docx")
@limiter.limit("20/minute")
def export_word_document(
    request: Request,
    req: DocxExportRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        docx_bytes = generate_docx_bytes(req.title, req.content)
        disposition = _build_content_disposition(req.filename, ".docx", "FolioMind_Export")
        return StreamingResponse(
            iter([docx_bytes]),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": disposition},
        )
    except Exception:
        logger.exception("DOCX export failed")
        raise HTTPException(status_code=500, detail="Failed to export Word document.")


class PdfExportRequest(BaseModel):
    title: str = Field(..., max_length=250)
    content: str = Field(..., max_length=500000)
    filename: str = Field("FolioMind_Export.pdf", max_length=180)
    language: Literal["en", "fr", "ar", "auto"] = "auto"


@router.post("/export/pdf")
@limiter.limit("20/minute")
def export_pdf_document(
    request: Request,
    req: PdfExportRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        pdf_bytes = generate_pdf_bytes(req.title, req.content, req.language)
        disposition = _build_content_disposition(req.filename, ".pdf", "FolioMind_Export")
        return StreamingResponse(
            iter([pdf_bytes]),
            media_type="application/pdf",
            headers={"Content-Disposition": disposition},
        )
    except Exception:
        logger.exception("PDF export failed")
        raise HTTPException(status_code=500, detail="Failed to export PDF document.")


class SummaryRequest(BaseModel):
    language: Literal["en", "fr", "ar", "auto"] = "auto"


class UrlIngestRequest(BaseModel):
    url: str = Field(..., min_length=4, max_length=2048)
    language: Literal["en", "fr", "ar", "auto"] = "auto"


@router.post("/documents/ingest-url")
@limiter.limit("12/minute")
def ingest_web_url(
    request: Request,
    req: UrlIngestRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        res = ingest_url_fast(req.url, current_user["id"], req.language)
        res.setdefault("folder_id", None)
        return res
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        logger.exception("URL ingestion failed")
        raise HTTPException(status_code=500, detail="Failed to index URL.")


@router.post("/documents/upload")
@limiter.limit("12/minute")
def upload_document(
    request: Request,
    file: UploadFile = File(...),
    language: str = Form("auto"),
    current_user: dict = Depends(get_current_user),
):
    safe_original_name = os.path.basename(file.filename or "").strip()
    if not safe_original_name or not safe_original_name.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    safe_lang = language if language in ("en", "fr", "ar", "auto") else "auto"
    os.makedirs("storage/temp", exist_ok=True)
    temp_path = os.path.join("storage/temp", f"{uuid.uuid4()}.pdf")

    try:
        max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
        written = 0
        checked_header = False

        with open(temp_path, "wb") as buffer:
            while True:
                chunk = file.file.read(1024 * 1024)
                if not chunk:
                    break
                if not checked_header:
                    checked_header = True
                    if b"%PDF-" not in chunk[:1024]:
                        raise HTTPException(status_code=400, detail="Invalid PDF file header.")
                written += len(chunk)
                if written > max_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File exceeds maximum allowed size ({settings.MAX_UPLOAD_MB} MB).",
                    )
                buffer.write(chunk)

        if written == 0:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")

        res = ingest_pdf_fast(temp_path, safe_original_name, current_user["id"], safe_lang)
        res.setdefault("source_type", "pdf")
        res.setdefault("source_url", None)
        res.setdefault("folder_id", None)
        return res
    except HTTPException:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise
    except Exception:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        logger.exception("PDF upload processing failed")
        raise HTTPException(status_code=500, detail="Failed to process PDF.")


@router.get("/documents/{document_id}/file")
def get_protected_document_file(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    clean_doc_id = str(doc["id"])
    pdf_path = get_document_pdf_path(clean_doc_id, current_user["id"])
    if not pdf_path:
        raise HTTPException(status_code=404, detail="PDF file missing from storage.")

    safe_title = re.sub(r"[\r\n\"'\\]+", "_", os.path.basename(doc["title"] or "document")).strip()
    download_name = safe_title if safe_title.lower().endswith(".pdf") else f"{safe_title}.pdf"

    return FileResponse(
        path=pdf_path,
        media_type="application/pdf",
        filename=download_name,
    )


@router.get("/documents/{document_id}/content")
def get_document_structured_content(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    clean_doc_id = str(doc["id"])
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT page_number, content
                FROM document_chunks
                WHERE document_id = %s::uuid
                ORDER BY page_number ASC, id ASC;
                """,
                (clean_doc_id,),
            )
            rows = cur.fetchall()

    pages_map: dict[int, list[str]] = {}
    for r in rows:
        p = r["page_number"]
        pages_map.setdefault(p, []).append(r["content"])

    pages = [
        {"page_number": p, "content": "\n\n".join(parts)}
        for p, parts in sorted(pages_map.items())
    ]

    return {
        "id": clean_doc_id,
        "title": doc["title"],
        "total_pages": doc["total_pages"],
        "source_type": doc.get("source_type") or "pdf",
        "source_url": doc.get("source_url"),
        "pages": pages,
    }


@router.get("/documents/{document_id}/status")
def document_indexing_status(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    return get_job_status(str(doc["id"]))


@router.post("/documents/{document_id}/cancel")
def cancel_document_indexing(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    clean_doc_id = str(doc["id"])
    cancel_indexing_job(clean_doc_id)
    cleanup_cancelled_document(clean_doc_id, current_user["id"])
    return {"status": "cancelled", "message": "Indexing stopped and document removed."}


@router.get("/documents")
def list_documents(current_user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, folder_id, title, total_pages, source_type, source_url, created_at
                FROM documents
                WHERE user_id = %s::uuid
                ORDER BY created_at DESC;
                """,
                (current_user["id"],),
            )
            docs = cur.fetchall()
            for d in docs:
                d["id"] = str(d["id"])
                d["folder_id"] = str(d["folder_id"]) if d.get("folder_id") else None
                d["source_type"] = d.get("source_type") or "pdf"
                d["created_at"] = d["created_at"].isoformat()
            return docs


@router.get("/documents/{document_id}")
def get_document(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    clean_doc_id = str(doc["id"])
    doc["id"] = clean_doc_id
    doc["folder_id"] = str(doc["folder_id"]) if doc.get("folder_id") else None
    doc["source_type"] = doc.get("source_type") or "pdf"
    doc["created_at"] = doc["created_at"].isoformat()
    doc["job"] = get_job_status(clean_doc_id)
    return doc


@router.delete("/documents/{document_id}")
def delete_document(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    clean_doc_id = str(doc["id"])
    cancel_indexing_job(clean_doc_id)
    cleanup_cancelled_document(clean_doc_id, current_user["id"])
    return {"message": "Document and vector indexes deleted successfully."}


@router.get("/documents/{document_id}/messages")
def list_document_messages(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    return get_chat_history(current_user["id"], str(doc["id"]))


@router.delete("/documents/{document_id}/messages")
def delete_document_messages(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    clear_chat_history(current_user["id"], str(doc["id"]))
    return {"status": "cleared", "message": "Chat history cleared."}


@router.get("/general/messages")
def list_general_messages(current_user: dict = Depends(get_current_user)):
    return get_chat_history(current_user["id"], None)


@router.delete("/general/messages")
def delete_general_messages(current_user: dict = Depends(get_current_user)):
    clear_chat_history(current_user["id"], None)
    return {"status": "cleared", "message": "General chat history cleared."}


@router.post("/documents/{document_id}/summary")
@limiter.limit("10/minute")
def regenerate_document_summary(
    request: Request,
    document_id: str,
    req: SummaryRequest,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    try:
        summary = generate_document_summary(current_user["id"], str(doc["id"]), req.language)
        return {"summary": summary}
    except Exception:
        logger.exception("Summary generation failed")
        raise HTTPException(status_code=500, detail="Failed to generate summary.")


class StudyKitRequest(BaseModel):
    language: Literal["en", "fr", "ar", "auto"] = "auto"
    scope: Literal["single", "all"] = "single"
    topic: str = Field("", max_length=250)


@router.post("/documents/{document_id}/study-kit")
@limiter.limit("10/minute")
def create_document_study_kit(
    request: Request,
    document_id: str,
    req: StudyKitRequest,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    try:
        return generate_study_kit(
            current_user["id"], str(doc["id"]), req.language, req.scope, req.topic
        )
    except Exception:
        logger.exception("Study kit generation failed")
        raise HTTPException(status_code=500, detail="Failed to generate study kit.")


class ExactSearchRequest(BaseModel):
    query: str = Field(..., max_length=200)
    scope: Literal["single", "all"] = "single"


@router.post("/documents/{document_id}/search")
def search_document_keywords(
    document_id: str,
    req: ExactSearchRequest,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    if not req.query.strip():
        return {"results": []}
    try:
        results = search_exact_phrases(
            current_user["id"], str(doc["id"]), req.query, req.scope
        )
        return {"results": results}
    except Exception:
        logger.exception("Exact search failed")
        raise HTTPException(status_code=500, detail="Failed to search documents.")


@router.post("/chat/stream")
@limiter.limit("30/minute")
def chat_stream(
    request: Request,
    req: ChatRequest,
    current_user: dict = Depends(get_current_user),
):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    clean_doc_id = (req.document_id or "").strip() or None
    clean_session_id = (req.session_id or "").strip() or None

    if clean_doc_id:
        if req.scope != "general":
            doc = _assert_document_owner(clean_doc_id, current_user["id"])
            clean_doc_id = str(doc["id"])
        else:
            clean_doc_id = _validate_uuid(clean_doc_id, "document_id")

    if clean_session_id:
        clean_session_id = _assert_session_owner(clean_session_id, current_user["id"])

    return StreamingResponse(
        stream_rag_answer(
            current_user["id"],
            clean_doc_id,
            req.question,
            req.history,
            req.language,
            req.truncate_from_count,
            req.scope,
            clean_session_id,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )