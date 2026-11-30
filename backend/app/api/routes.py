import os
import shutil
import uuid
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app.core.database import get_db_connection
import re
from urllib.parse import quote

from app.services.ingestion import (
    ingest_pdf_fast,
    get_job_status,
    cancel_indexing_job,
    cleanup_cancelled_document,
)
from app.services.rag_service import (
    stream_rag_answer,
    get_chat_history,
    clear_chat_history,
    generate_document_summary,
    generate_study_kit,
    search_exact_phrases,
    generate_docx_bytes,
)


router = APIRouter()


class ChatRequest(BaseModel):
    document_id: str
    question: str
    history: list[dict] = []
    language: str = "auto"
    truncate_from_count: int | None = None
    scope: str = "single"  # "single" or "all"

class DocxExportRequest(BaseModel):
    title: str
    content: str
    filename: str = "FolioMind_Export.docx"


@router.post("/export/docx")
def export_word_document(req: DocxExportRequest):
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
def upload_document(
    file: UploadFile = File(...),
    language: str = Form("auto"),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    os.makedirs("storage/temp", exist_ok=True)
    temp_path = os.path.join("storage/temp", f"{uuid.uuid4()}.pdf")

    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        return ingest_pdf_fast(temp_path, file.filename, language)
    except Exception as e:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {str(e)}")


@router.get("/documents/{document_id}/status")
def document_indexing_status(document_id: str):
    return get_job_status(document_id)


@router.post("/documents/{document_id}/cancel")
def cancel_document_indexing(document_id: str):
    cancel_indexing_job(document_id)
    cleanup_cancelled_document(document_id)
    return {"status": "cancelled", "message": "Indexing stopped and document removed."}


@router.get("/documents")
def list_documents():
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, title, total_pages, created_at FROM documents ORDER BY created_at DESC;"
            )
            docs = cur.fetchall()
            for d in docs:
                d["id"] = str(d["id"])
                d["created_at"] = d["created_at"].isoformat()
            return docs


@router.get("/documents/{document_id}")
def get_document(document_id: str):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, title, total_pages, summary, created_at FROM documents WHERE id = %s::uuid;",
                (document_id,),
            )
            doc = cur.fetchone()
            if not doc:
                raise HTTPException(status_code=404, detail="Document not found.")
            doc["id"] = str(doc["id"])
            doc["created_at"] = doc["created_at"].isoformat()
            doc["job"] = get_job_status(document_id)
            return doc


@router.delete("/documents/{document_id}")
def delete_document(document_id: str):
    cancel_indexing_job(document_id)
    cleanup_cancelled_document(document_id)
    return {"message": "Document and vector indexes deleted successfully."}


@router.get("/documents/{document_id}/messages")
def list_document_messages(document_id: str):
    return get_chat_history(document_id)


@router.delete("/documents/{document_id}/messages")
def delete_document_messages(document_id: str):
    clear_chat_history(document_id)
    return {"status": "cleared", "message": "Chat history cleared."}


@router.post("/documents/{document_id}/summary")
def regenerate_document_summary(document_id: str, req: SummaryRequest):
    try:
        summary = generate_document_summary(document_id, req.language)
        return {"summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
class StudyKitRequest(BaseModel):
    language: str = "auto"
    scope: str = "single"
    topic: str = ""


@router.post("/documents/{document_id}/study-kit")
def create_document_study_kit(document_id: str, req: StudyKitRequest):
    try:
        return generate_study_kit(document_id, req.language, req.scope, req.topic)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class ExactSearchRequest(BaseModel):
    query: str
    scope: str = "single"


@router.post("/documents/{document_id}/search")
def search_document_keywords(document_id: str, req: ExactSearchRequest):
    if not req.query.strip():
        return {"results": []}
    try:
        results = search_exact_phrases(document_id, req.query, req.scope)
        return {"results": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/chat/stream")
def chat_stream(req: ChatRequest):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    return StreamingResponse(
        stream_rag_answer(
            req.document_id,
            req.question,
            req.history,
            req.language,
            req.truncate_from_count,
            req.scope,
        ),
        media_type="text/event-stream",
    )