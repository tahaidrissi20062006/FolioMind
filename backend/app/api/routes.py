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
from app.services.ingestion import (
    cancel_indexing_job,
    cleanup_cancelled_document,
    get_document_pdf_path,
    get_job_status,
    ingest_pdf_fast,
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

router = APIRouter()


def _assert_document_owner(document_id: str, user_id: str) -> dict:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, title, total_pages, summary, created_at
                FROM documents
                WHERE id = %s::uuid AND user_id = %s::uuid;
                """,
                (document_id, user_id),
            )
            doc = cur.fetchone()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found or access denied.")
    return doc


class ChatRequest(BaseModel):
    document_id: str | None = None
    question: str
    history: list[dict] | None = None
    language: str = "en"
    truncate_from_count: int | None = None
    scope: str = "single"  # "single", "all", or "general"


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


class SummaryRequest(BaseModel):
    language: str = "auto"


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

        return ingest_pdf_fast(temp_path, file.filename, current_user["id"], language)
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
                SELECT id, title, total_pages, created_at
                FROM documents
                WHERE user_id = %s::uuid
                ORDER BY created_at DESC;
                """,
                (current_user["id"],),
            )
            docs = cur.fetchall()
            for d in docs:
                d["id"] = str(d["id"])
                d["created_at"] = d["created_at"].isoformat()
            return docs


@router.get("/documents/{document_id}")
def get_document(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    doc = _assert_document_owner(document_id, current_user["id"])
    doc["id"] = str(doc["id"])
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
        ),
        media_type="text/event-stream",
    )