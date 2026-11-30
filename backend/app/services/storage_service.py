import gc
import json
import logging
import math
import os
import shutil
import fitz
import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)

SINGLE_UPLOAD_LIMIT_BYTES = 45 * 1024 * 1024  # 45 MB (below Supabase 50 MB limit)
TARGET_PART_BYTES = 35 * 1024 * 1024          # 35 MB per split part


def is_cloud_storage_enabled() -> bool:
    return bool(settings.SUPABASE_URL.strip() and settings.SUPABASE_SERVICE_ROLE_KEY.strip())


def _storage_base_url() -> str:
    return f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1"


def _auth_headers() -> dict[str, str]:
    key = settings.SUPABASE_SERVICE_ROLE_KEY.strip()
    return {
        "apikey": key,
        "Authorization": f"Bearer {key}",
    }


def _object_key(user_id: str, document_id: str) -> str:
    return f"{user_id}/{document_id}.pdf"


def _manifest_key(user_id: str, document_id: str) -> str:
    return f"{user_id}/{document_id}.manifest.json"


def _part_key(user_id: str, document_id: str, part_idx: int) -> str:
    return f"{user_id}/{document_id}_part_{part_idx:03d}.pdf"


def _local_user_pdf_path(user_id: str, document_id: str) -> str:
    return os.path.join(settings.UPLOAD_DIR, str(user_id), f"{document_id}.pdf")


def _legacy_local_pdf_path(document_id: str) -> str:
    return os.path.join(settings.UPLOAD_DIR, f"{document_id}.pdf")


def _free_pdf_mem() -> None:
    try:
        fitz.TOOLS.store_shrink(100)
    except Exception:
        pass
    gc.collect()


def ensure_storage_bucket() -> None:
    """Create the private PDF bucket in Supabase if it does not exist yet."""
    if not is_cloud_storage_enabled():
        return

    bucket = settings.SUPABASE_STORAGE_BUCKET
    url = f"{_storage_base_url()}/bucket/{bucket}"
    try:
        with httpx.Client(timeout=20.0) as client:
            res = client.get(url, headers=_auth_headers())
            if res.status_code == 200:
                return
            create_res = client.post(
                f"{_storage_base_url()}/bucket",
                headers={**_auth_headers(), "Content-Type": "application/json"},
                json={"id": bucket, "name": bucket, "public": False},
            )
            if create_res.status_code not in (200, 201, 409):
                logger.warning(f"Supabase bucket check returned {create_res.status_code}: {create_res.text}")
    except Exception as exc:
        logger.warning(f"Could not verify Supabase bucket: {exc}")


def _upload_file_stream(upload_url: str, file_path: str, content_type: str = "application/pdf") -> None:
    with open(file_path, "rb") as f:
        with httpx.Client(timeout=180.0) as client:
            res = client.post(
                upload_url,
                headers={
                    **_auth_headers(),
                    "Content-Type": content_type,
                    "x-upsert": "true",
                },
                content=f,
            )
            if res.status_code not in (200, 201):
                raise RuntimeError(
                    f"Supabase Storage upload failed ({res.status_code}): {res.text}"
                )


def _download_file_stream(download_url: str, dest_path: str) -> bool:
    with httpx.Client(timeout=180.0) as client:
        with client.stream("GET", download_url, headers=_auth_headers()) as res:
            if res.status_code != 200:
                return False
            os.makedirs(os.path.dirname(dest_path), exist_ok=True)
            with open(dest_path, "wb") as out:
                for chunk in res.iter_bytes(chunk_size=65536):
                    out.write(chunk)
            return True


def save_pdf_to_storage(temp_path: str, user_id: str, document_id: str) -> str:
    """
    Save PDF locally and upload to Supabase Storage. Automatically splits PDFs
    larger than 45 MB into multi-part sub-PDFs to stay within Supabase's 50 MB
    per-object limit on the free tier.
    """
    local_path = _local_user_pdf_path(user_id, document_id)
    os.makedirs(os.path.dirname(local_path), exist_ok=True)
    shutil.copy2(temp_path, local_path)

    if not is_cloud_storage_enabled():
        return local_path

    ensure_storage_bucket()
    bucket = settings.SUPABASE_STORAGE_BUCKET
    file_size = os.path.getsize(local_path)

    if file_size <= SINGLE_UPLOAD_LIMIT_BYTES:
        obj_key = _object_key(user_id, document_id)
        upload_url = f"{_storage_base_url()}/object/{bucket}/{obj_key}"
        _upload_file_stream(upload_url, local_path)
        return local_path

    # Multi-part split for massive books (> 45 MB)
    src_doc = fitz.open(local_path)
    total_pages = len(src_doc)
    est_parts = max(2, math.ceil(file_size / TARGET_PART_BYTES))
    step = max(1, math.ceil(total_pages / est_parts))

    part_idx = 0
    cursor = 0
    try:
        while cursor < total_pages:
            cur_step = step
            while True:
                end_page = min(cursor + cur_step, total_pages)
                part_tmp = f"{local_path}.part_{part_idx}.tmp"

                part_doc = fitz.open()
                part_doc.insert_pdf(src_doc, from_page=cursor, to_page=end_page - 1)
                part_doc.save(part_tmp, deflate=True, garbage=3)
                part_doc.close()
                _free_pdf_mem()

                part_size = os.path.getsize(part_tmp)
                if part_size > SINGLE_UPLOAD_LIMIT_BYTES and (end_page - cursor) > 1:
                    os.remove(part_tmp)
                    cur_step = max(1, (end_page - cursor) // 2)
                    continue

                part_url = f"{_storage_base_url()}/object/{bucket}/{_part_key(user_id, document_id, part_idx)}"
                try:
                    _upload_file_stream(part_url, part_tmp)
                finally:
                    if os.path.exists(part_tmp):
                        os.remove(part_tmp)

                part_idx += 1
                cursor = end_page
                break
    finally:
        src_doc.close()
        _free_pdf_mem()

    manifest_bytes = json.dumps({"parts": part_idx, "total_pages": total_pages}).encode("utf-8")
    manifest_url = f"{_storage_base_url()}/object/{bucket}/{_manifest_key(user_id, document_id)}"
    with httpx.Client(timeout=30.0) as client:
        res = client.post(
            manifest_url,
            headers={
                **_auth_headers(),
                "Content-Type": "application/json",
                "x-upsert": "true",
            },
            content=manifest_bytes,
        )
        if res.status_code not in (200, 201):
            raise RuntimeError(f"Supabase manifest upload failed ({res.status_code}): {res.text}")

    return local_path


def resolve_pdf_local_path(user_id: str, document_id: str) -> str | None:
    """
    Return a valid local path to the PDF. Automatically downloads single or
    multi-part PDFs from Supabase Storage if local cache was cleared.
    """
    user_path = _local_user_pdf_path(user_id, document_id)
    if os.path.exists(user_path):
        return user_path

    legacy_path = _legacy_local_pdf_path(document_id)
    if os.path.exists(legacy_path):
        return legacy_path

    if not is_cloud_storage_enabled():
        return None

    bucket = settings.SUPABASE_STORAGE_BUCKET
    single_url = f"{_storage_base_url()}/object/{bucket}/{_object_key(user_id, document_id)}"

    try:
        if _download_file_stream(single_url, user_path):
            return user_path

        # Fallback: check for multi-part manifest (> 45 MB books)
        manifest_url = f"{_storage_base_url()}/object/{bucket}/{_manifest_key(user_id, document_id)}"
        with httpx.Client(timeout=30.0) as client:
            m_res = client.get(manifest_url, headers=_auth_headers())
            if m_res.status_code != 200:
                return None
            manifest = m_res.json()

        num_parts = int(manifest.get("parts", 0))
        if num_parts <= 0:
            return None

        os.makedirs(os.path.dirname(user_path), exist_ok=True)
        merged_doc = fitz.open()
        try:
            for idx in range(num_parts):
                part_tmp = f"{user_path}.dl_{idx}.tmp"
                part_url = f"{_storage_base_url()}/object/{bucket}/{_part_key(user_id, document_id, idx)}"
                if not _download_file_stream(part_url, part_tmp):
                    return None
                p_doc = fitz.open(part_tmp)
                merged_doc.insert_pdf(p_doc)
                p_doc.close()
                os.remove(part_tmp)
                _free_pdf_mem()

            merged_doc.save(user_path)
            return user_path
        finally:
            merged_doc.close()
            _free_pdf_mem()
    except Exception as exc:
        logger.error(f"Failed to fetch PDF {document_id} from Supabase Storage: {exc}")
        if os.path.exists(user_path):
            try:
                os.remove(user_path)
            except OSError:
                pass
        return None


def delete_pdf_from_storage(user_id: str, document_id: str) -> None:
    """Remove single or multi-part PDF from both local disk cache and Supabase Storage."""
    for path in (_local_user_pdf_path(user_id, document_id), _legacy_local_pdf_path(document_id)):
        if os.path.exists(path):
            try:
                os.remove(path)
            except OSError:
                pass

    if not is_cloud_storage_enabled():
        return

    bucket = settings.SUPABASE_STORAGE_BUCKET
    prefixes = [
        _object_key(user_id, document_id),
        _manifest_key(user_id, document_id),
    ]

    try:
        manifest_url = f"{_storage_base_url()}/object/{bucket}/{_manifest_key(user_id, document_id)}"
        with httpx.Client(timeout=20.0) as client:
            m_res = client.get(manifest_url, headers=_auth_headers())
            if m_res.status_code == 200:
                num_parts = int(m_res.json().get("parts", 0))
                for idx in range(num_parts):
                    prefixes.append(_part_key(user_id, document_id, idx))

            delete_url = f"{_storage_base_url()}/object/{bucket}"
            client.delete(
                delete_url,
                headers={**_auth_headers(), "Content-Type": "application/json"},
                json={"prefixes": prefixes},
            )
    except Exception as exc:
        logger.warning(f"Failed to delete PDF {document_id} from Supabase Storage: {exc}")