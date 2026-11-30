import logging
import os
import shutil
import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)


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


def _local_user_pdf_path(user_id: str, document_id: str) -> str:
    return os.path.join(settings.UPLOAD_DIR, str(user_id), f"{document_id}.pdf")


def _legacy_local_pdf_path(document_id: str) -> str:
    return os.path.join(settings.UPLOAD_DIR, f"{document_id}.pdf")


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


def save_pdf_to_storage(temp_path: str, user_id: str, document_id: str) -> str:
    """
    Save PDF locally for fast indexing/OCR and upload it to Supabase Storage
    when cloud credentials are configured. Returns the local file path.
    """
    local_path = _local_user_pdf_path(user_id, document_id)
    os.makedirs(os.path.dirname(local_path), exist_ok=True)
    shutil.copy2(temp_path, local_path)

    if is_cloud_storage_enabled():
        ensure_storage_bucket()
        bucket = settings.SUPABASE_STORAGE_BUCKET
        obj_key = _object_key(user_id, document_id)
        upload_url = f"{_storage_base_url()}/object/{bucket}/{obj_key}"

        with open(local_path, "rb") as f:
            pdf_bytes = f.read()

        with httpx.Client(timeout=120.0) as client:
            res = client.post(
                upload_url,
                headers={
                    **_auth_headers(),
                    "Content-Type": "application/pdf",
                    "x-upsert": "true",
                },
                content=pdf_bytes,
            )
            if res.status_code not in (200, 201):
                raise RuntimeError(
                    f"Supabase Storage upload failed ({res.status_code}): {res.text}"
                )

    return local_path


def resolve_pdf_local_path(user_id: str, document_id: str) -> str | None:
    """
    Return a valid local path to the PDF. If missing locally (e.g. after cloud
    container restart), automatically download and cache it from Supabase Storage.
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
    obj_key = _object_key(user_id, document_id)
    download_url = f"{_storage_base_url()}/object/{bucket}/{obj_key}"

    try:
        with httpx.Client(timeout=120.0) as client:
            res = client.get(download_url, headers=_auth_headers())
            if res.status_code != 200:
                return None

            os.makedirs(os.path.dirname(user_path), exist_ok=True)
            with open(user_path, "wb") as f:
                f.write(res.content)
            return user_path
    except Exception as exc:
        logger.error(f"Failed to fetch PDF {document_id} from Supabase Storage: {exc}")
        return None


def delete_pdf_from_storage(user_id: str, document_id: str) -> None:
    """Remove PDF from both local disk cache and Supabase Storage."""
    for path in (_local_user_pdf_path(user_id, document_id), _legacy_local_pdf_path(document_id)):
        if os.path.exists(path):
            try:
                os.remove(path)
            except OSError:
                pass

    if is_cloud_storage_enabled():
        bucket = settings.SUPABASE_STORAGE_BUCKET
        obj_key = _object_key(user_id, document_id)
        delete_url = f"{_storage_base_url()}/object/{bucket}"
        try:
            with httpx.Client(timeout=30.0) as client:
                client.delete(
                    delete_url,
                    headers={**_auth_headers(), "Content-Type": "application/json"},
                    json={"prefixes": [obj_key]},
                )
        except Exception as exc:
            logger.warning(f"Failed to delete PDF {document_id} from Supabase Storage: {exc}")