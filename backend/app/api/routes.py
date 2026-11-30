import os
import re
import shutil
import uuid
from urllib.parse import quote
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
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

router = APIRouter()
ensure_document_source_columns()
ensure_workspace_org_schema()
ensure_mindmap_schema()
ensure_notes_schema()


def _assert_document_owner(document_id: str, user_id: str) -> dict:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, folder_id, title, total_pages, summary, source_type, source_url, created_at
                FROM documents
                WHERE id = %s::uuid AND user_id = %s::uuid;
                """,
                (document_id, user_id),
            )
            doc = cur.fetchone()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found or access denied.")
    return doc


# ==================== FOLDERS ENDPOINTS ====================

class FolderCreateRequest(BaseModel):
    name: str
    color: str = "violet"


class FolderUpdateRequest(BaseModel):
    name: str | None = None
    color: str | None = None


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
    try:
        return update_folder(current_user["id"], folder_id, req.name, req.color)
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))


@router.delete("/folders/{folder_id}")
def delete_user_folder(
    folder_id: str,
    current_user: dict = Depends(get_current_user),
):
    delete_folder(current_user["id"], folder_id)
    return {"status": "deleted"}


@router.patch("/documents/{document_id}/folder")
def move_document_to_folder(
    document_id: str,
    req: AssignFolderRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        assign_document_folder(current_user["id"], document_id, req.folder_id)
        return {"status": "updated", "folder_id": req.folder_id}
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))


# ==================== MULTI-SESSION CHATS ENDPOINTS ====================

class SessionCreateRequest(BaseModel):
    title: str | None = None


class SessionRenameRequest(BaseModel):
    title: str


@router.get("/documents/{document_id}/sessions")
def get_document_sessions(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    return list_or_init_sessions(current_user["id"], document_id)


@router.post("/documents/{document_id}/sessions")
def create_document_session(
    document_id: str,
    req: SessionCreateRequest,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    return create_session(current_user["id"], document_id, req.title)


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
    try:
        return rename_session(current_user["id"], session_id, req.title)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))


@router.delete("/sessions/{session_id}")
def delete_chat_session(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    delete_session(current_user["id"], session_id)
    return {"status": "deleted"}


@router.get("/sessions/{session_id}/messages")
def list_session_messages(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    try:
        return get_session_messages(current_user["id"], session_id)
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))


@router.delete("/sessions/{session_id}/messages")
def wipe_session_messages(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    clear_session_messages(current_user["id"], session_id)
    return {"status": "cleared"}


# ==================== MIND MAP ENDPOINTS ====================

class MindMapRequest(BaseModel):
    language: str = "auto"
    scope: str = "single"
    topic: str = ""


@router.get("/documents/{document_id}/mindmap")
def fetch_document_mindmap(
    document_id: str,
    scope: str = "single",
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    saved = get_saved_mindmap(current_user["id"], document_id, scope)
    return {"mindmap": saved}


@router.post("/documents/{document_id}/mindmap")
@limiter.limit("10/minute")
def build_document_mindmap(
    request: Request,
    document_id: str,
    req: MindMapRequest,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    try:
        result = generate_document_mindmap(
            current_user["id"],
            document_id,
            req.language,
            req.scope,
            req.topic,
        )
        return {"mindmap": result}
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==================== COMPARATIVE ANALYSIS ENDPOINT ====================

class CompareRequest(BaseModel):
    query: str
    target_a: str = ""
    target_b: str = ""
    language: str = "auto"
    scope: str = "all"


@router.post("/documents/{document_id}/compare")
@limiter.limit("10/minute")
def compare_vault_concepts(
    request: Request,
    document_id: str,
    req: CompareRequest,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    try:
        result = generate_comparative_analysis(
            current_user["id"],
            document_id,
            req.query,
            req.target_a,
            req.target_b,
            req.language,
            req.scope,
        )
        return {"comparison": result}
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
# ==================== RESEARCH REPORT BUILDER ENDPOINT ====================

class ReportRequest(BaseModel):
    topic: str
    report_style: str = "academic"
    language: str = "auto"
    scope: str = "all"


@router.post("/documents/{document_id}/report")
@limiter.limit("10/minute")
def build_research_report(
    request: Request,
    document_id: str,
    req: ReportRequest,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    try:
        report = generate_research_report(
            current_user["id"],
            document_id,
            req.topic,
            req.report_style,
            req.language,
            req.scope,
        )
        return {"report": report}
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))   
# ==================== SMART NOTES & BOOKMARKS ENDPOINTS ====================

class NoteCreateRequest(BaseModel):
    page_number: int = 1
    title: str = ""
    content: str
    tag: str = "quote"


@router.get("/documents/{document_id}/notes")
def get_document_notes(
    document_id: str,
    scope: str = "all",
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    return list_user_notes(current_user["id"], document_id, scope)


@router.post("/documents/{document_id}/notes")
def add_document_note(
    document_id: str,
    req: NoteCreateRequest,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    try:
        return create_user_note(
            current_user["id"],
            document_id,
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
    delete_user_note(current_user["id"], note_id)
    return {"status": "deleted"}
# ==================== CORE RAG, DOCUMENTS & EXPORT ====================

class ChatRequest(BaseModel):
    document_id: str | None = None
    session_id: str | None = None
    question: str
    history: list[dict] | None = None
    language: str = "en"
    truncate_from_count: int | None = None
    scope: str = "single"


class DocxExportRequest(BaseModel):
    title: str
    content: str
    filename: str = "FolioMind_Export.docx"


@router.post("/export/docx")
def export_word_document(
    req: DocxExportRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        docx_bytes = generate_docx_bytes(req.title, req.content)
        safe_ascii = (
            re.sub(r"[^A-Za-z0-9_.-]+", "_", req.filename).strip("_")
            or "FolioMind_Export.docx"
        )
        if not safe_ascii.lower().endswith(".docx"):
            safe_ascii += ".docx"
        raw_utf8 = (
            req.filename
            if req.filename.lower().endswith(".docx")
            else f"{req.filename}.docx"
        )
        utf8_encoded = quote(raw_utf8)

        return StreamingResponse(
            iter([docx_bytes]),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={
                "Content-Disposition": f"attachment; filename=\"{safe_ascii}\"; filename*=UTF-8''{utf8_encoded}"
            },
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
class PdfExportRequest(BaseModel):
    title: str
    content: str
    filename: str = "FolioMind_Export.pdf"
    language: str = "auto"


@router.post("/export/pdf")
def export_pdf_document(
    req: PdfExportRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        pdf_bytes = generate_pdf_bytes(req.title, req.content, req.language)
        safe_ascii = (
            re.sub(r"[^A-Za-z0-9_.-]+", "_", req.filename).strip("_")
            or "FolioMind_Export.pdf"
        )
        if not safe_ascii.lower().endswith(".pdf"):
            safe_ascii += ".pdf"
        raw_utf8 = (
            req.filename
            if req.filename.lower().endswith(".pdf")
            else f"{req.filename}.pdf"
        )
        utf8_encoded = quote(raw_utf8)

        return StreamingResponse(
            iter([pdf_bytes]),
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=\"{safe_ascii}\"; filename*=UTF-8''{utf8_encoded}"
            },
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


class SummaryRequest(BaseModel):
    language: str = "auto"


class UrlIngestRequest(BaseModel):
    url: str
    language: str = "auto"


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
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to index URL: {str(e)}")


@router.post("/documents/upload")
@limiter.limit("12/minute")
def upload_document(
    request: Request,
    file: UploadFile = File(...),
    language: str = Form("auto"),
    current_user: dict = Depends(get_current_user),
):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    os.makedirs("storage/temp", exist_ok=True)
    temp_path = os.path.join("storage/temp", f"{uuid.uuid4()}.pdf")

    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
        if os.path.getsize(temp_path) > max_bytes:
            os.remove(temp_path)
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds maximum allowed size ({settings.MAX_UPLOAD_MB} MB).",
            )

        res = ingest_pdf_fast(temp_path, file.filename, current_user["id"], language)
        res.setdefault("source_type", "pdf")
        res.setdefault("source_url", None)
        res.setdefault("folder_id", None)
        return res
    except HTTPException:
        raise
    except Exception as e:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {str(e)}")


@router.get("/documents/{document_id}/file")
def get_protected_document_file(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    pdf_path = get_document_pdf_path(document_id, current_user["id"])
    if not pdf_path:
        raise HTTPException(status_code=404, detail="PDF file missing from storage.")

    return FileResponse(
        path=pdf_path,
        media_type="application/pdf",
        filename=doc["title"] if doc["title"].lower().endswith(".pdf") else f"{doc['title']}.pdf",
    )


@router.get("/documents/{document_id}/content")
def get_document_structured_content(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT page_number, content
                FROM document_chunks
                WHERE document_id = %s::uuid
                ORDER BY page_number ASC, id ASC;
                """,
                (document_id,),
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
        "id": str(doc["id"]),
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
    _assert_document_owner(document_id, current_user["id"])
    return get_job_status(document_id)


@router.post("/documents/{document_id}/cancel")
def cancel_document_indexing(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    cancel_indexing_job(document_id)
    cleanup_cancelled_document(document_id, current_user["id"])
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
    doc["id"] = str(doc["id"])
    doc["folder_id"] = str(doc["folder_id"]) if doc.get("folder_id") else None
    doc["source_type"] = doc.get("source_type") or "pdf"
    doc["created_at"] = doc["created_at"].isoformat()
    doc["job"] = get_job_status(document_id)
    return doc


@router.delete("/documents/{document_id}")
def delete_document(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    cancel_indexing_job(document_id)
    cleanup_cancelled_document(document_id, current_user["id"])
    return {"message": "Document and vector indexes deleted successfully."}


@router.get("/documents/{document_id}/messages")
def list_document_messages(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    return get_chat_history(current_user["id"], document_id)


@router.delete("/documents/{document_id}/messages")
def delete_document_messages(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    clear_chat_history(current_user["id"], document_id)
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
    _assert_document_owner(document_id, current_user["id"])
    try:
        summary = generate_document_summary(current_user["id"], document_id, req.language)
        return {"summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


class StudyKitRequest(BaseModel):
    language: str = "auto"
    scope: str = "single"
    topic: str = ""


@router.post("/documents/{document_id}/study-kit")
@limiter.limit("10/minute")
def create_document_study_kit(
    request: Request,
    document_id: str,
    req: StudyKitRequest,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    try:
        return generate_study_kit(
            current_user["id"], document_id, req.language, req.scope, req.topic
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


class ExactSearchRequest(BaseModel):
    query: str
    scope: str = "single"


@router.post("/documents/{document_id}/search")
def search_document_keywords(
    document_id: str,
    req: ExactSearchRequest,
    current_user: dict = Depends(get_current_user),
):
    _assert_document_owner(document_id, current_user["id"])
    if not req.query.strip():
        return {"results": []}
    try:
        results = search_exact_phrases(
            current_user["id"], document_id, req.query, req.scope
        )
        return {"results": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/chat/stream")
@limiter.limit("30/minute")
def chat_stream(
    request: Request,
    req: ChatRequest,
    current_user: dict = Depends(get_current_user),
):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    if req.document_id and req.scope != "general":
        _assert_document_owner(req.document_id, current_user["id"])

    return StreamingResponse(
        stream_rag_answer(
            current_user["id"],
            req.document_id,
            req.question,
            req.history,
            req.language,
            req.truncate_from_count,
            req.scope,
            req.session_id,
        ),
        media_type="text/event-stream",
    )