import ipaddress
import logging
import os
import re
import socket
import threading
import uuid
from urllib.parse import unquote, urljoin, urlparse
import httpx
from bs4 import BeautifulSoup
from app.core.config import settings
from app.core.database import get_db_connection
from app.services.ingestion import (
    chunk_page_text,
    get_job_status,
    ingest_pdf_fast,
    run_background_vectorization,
    sanitize_text,
    update_job_status,
)

logger = logging.getLogger(__name__)

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8",
    "Accept-Language": "ar,fr;q=0.9,en;q=0.8",
}

NOISE_TAGS = (
    "script",
    "style",
    "noscript",
    "iframe",
    "svg",
    "canvas",
    "nav",
    "footer",
    "aside",
    "form",
    "button",
    "input",
    "select",
    "textarea",
)

_ALLOWED_PORTS = {None, 80, 443, 8080, 8443}
_MAX_REDIRECTS = 5
_MAX_HTML_BYTES = 5 * 1024 * 1024  # 5 MB cap for HTML/text articles
_BLOCKED_HOSTNAMES = {
    "localhost",
    "0.0.0.0",
    "metadata.google.internal",
    "metadata.goog",
}


def ensure_document_source_columns() -> None:
    """Idempotently add source_type and source_url columns to existing databases."""
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    ALTER TABLE documents
                    ADD COLUMN IF NOT EXISTS source_type VARCHAR(16) NOT NULL DEFAULT 'pdf';
                    """
                )
                cur.execute(
                    """
                    ALTER TABLE documents
                    ADD COLUMN IF NOT EXISTS source_url TEXT;
                    """
                )
            conn.commit()
    except Exception as exc:
        logger.warning("Failed to ensure document source columns: %s", exc)


def _is_forbidden_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped is not None:
        if _is_forbidden_ip(ip_obj.ipv4_mapped):
            return True
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_reserved
        or ip_obj.is_multicast
        or ip_obj.is_unspecified
    )


def validate_public_url(raw_url: str) -> str:
    """Validate URL format and block private/loopback/metadata IP addresses (SSRF protection)."""
    url = raw_url.strip()
    if not url:
        raise ValueError("URL cannot be empty.")
    if not re.match(r"^https?://", url, flags=re.IGNORECASE):
        url = f"https://{url}"

    parsed = urlparse(url)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.hostname:
        raise ValueError("Invalid URL. Please provide a valid http:// or https:// address.")
    if parsed.username or parsed.password:
        raise ValueError("URLs with embedded credentials are not permitted.")
    if parsed.port not in _ALLOWED_PORTS:
        raise ValueError("Unsupported URL port. Only standard HTTP/HTTPS ports are allowed.")

    hostname = parsed.hostname.lower().rstrip(".")
    if (
        hostname in _BLOCKED_HOSTNAMES
        or hostname.endswith(".local")
        or hostname.endswith(".localhost")
        or hostname.endswith(".internal")
    ):
        raise ValueError("Local or internal network URLs are not permitted.")

    try:
        addr_infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror as exc:
        raise ValueError(f"Could not resolve domain '{hostname}'.") from exc

    if not addr_infos:
        raise ValueError(f"Could not resolve domain '{hostname}'.")

    for info in addr_infos:
        ip_str = info[4][0]
        try:
            ip_obj = ipaddress.ip_address(ip_str)
        except ValueError:
            continue
        if _is_forbidden_ip(ip_obj):
            raise ValueError("Access to private or internal IP ranges is blocked.")

    return url


def _safe_remote_pdf_filename(url: str) -> str:
    raw_name = unquote(urlparse(url).path.split("/")[-1] or "")
    base_name = os.path.basename(raw_name).strip()
    base_name = re.sub(r"[\x00-\x1f\x7f\"'<>|:*?\\/]+", "_", base_name).strip("._ ")
    if not base_name:
        base_name = "Remote_Document.pdf"
    if not base_name.lower().endswith(".pdf"):
        base_name += ".pdf"
    return base_name[:180]


def _extract_article_from_html(html: str, fallback_url: str) -> tuple[str, list[str]]:
    """Extract clean article title and readable paragraphs from HTML."""
    soup = BeautifulSoup(html, "html.parser")

    title = ""
    og_title = soup.find("meta", property="og:title")
    if og_title and og_title.get("content"):
        title = sanitize_text(str(og_title["content"]))
    if not title and soup.title and soup.title.string:
        title = sanitize_text(soup.title.string)
    if not title:
        h1 = soup.find("h1")
        if h1:
            title = sanitize_text(h1.get_text(" ", strip=True))
    if not title:
        parsed = urlparse(fallback_url)
        slug = unquote(parsed.path.rstrip("/").split("/")[-1] or parsed.netloc)
        title = slug[:120] or "Web Article"

    for tag in soup.find_all(NOISE_TAGS):
        tag.decompose()

    main_container = (
        soup.find("article")
        or soup.find("main")
        or soup.find(attrs={"role": "main"})
        or soup.body
        or soup
    )

    if len(main_container.get_text(strip=True)) < 250 and soup.body:
        main_container = soup.body

    blocks: list[str] = []
    seen_lines: set[str] = set()

    for el in main_container.find_all(["h1", "h2", "h3", "h4", "p", "li", "blockquote", "pre"]):
        raw_text = el.get_text(" ", strip=True) if el.name != "pre" else el.get_text("\n", strip=True)
        clean_line = sanitize_text(raw_text)
        if len(clean_line) < 25:
            continue
        if clean_line in seen_lines:
            continue
        seen_lines.add(clean_line)

        if el.name in ("h1", "h2", "h3", "h4"):
            blocks.append(f"\n## {clean_line}\n")
        elif el.name == "li":
            blocks.append(f"• {clean_line}")
        else:
            blocks.append(clean_line)

    if not blocks:
        fallback_text = sanitize_text(main_container.get_text(" ", strip=True))
        if fallback_text:
            blocks = [fallback_text]

    return title[:200], blocks


def _paginate_blocks(blocks: list[str], chars_per_page: int = 2400) -> list[tuple[int, str]]:
    """Group extracted blocks into numbered logical pages so citations map cleanly."""
    pages: list[tuple[int, str]] = []
    current_parts: list[str] = []
    current_len = 0
    page_num = 1

    for block in blocks:
        block_len = len(block)
        if current_parts and (current_len + block_len > chars_per_page):
            pages.append((page_num, "\n\n".join(current_parts).strip()))
            page_num += 1
            current_parts = [block]
            current_len = block_len
        else:
            current_parts.append(block)
            current_len += block_len

    if current_parts:
        pages.append((page_num, "\n\n".join(current_parts).strip()))

    return pages


def _fetch_url_safely(initial_url: str) -> tuple[str, str, str | None, bytes]:
    """Fetch URL with per-hop SSRF validation and bounded streaming size checks."""
    current_url = validate_public_url(initial_url)
    max_pdf_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024

    with httpx.Client(
        timeout=httpx.Timeout(connect=8.0, read=25.0, write=10.0, pool=8.0),
        follow_redirects=False,
        headers=BROWSER_HEADERS,
    ) as client:
        for _ in range(_MAX_REDIRECTS + 1):
            with client.stream("GET", current_url) as response:
                if response.status_code in (301, 302, 303, 307, 308):
                    location = response.headers.get("location")
                    if not location:
                        raise ValueError("Redirect response missing Location header.")
                    next_url = urljoin(current_url, location)
                    current_url = validate_public_url(next_url)
                    continue

                if response.status_code >= 400:
                    raise ValueError(f"Website returned HTTP {response.status_code}.")

                content_type = response.headers.get("content-type", "").lower()
                is_pdf = (
                    "application/pdf" in content_type
                    or current_url.lower().split("?")[0].endswith(".pdf")
                )
                is_text = (
                    "text/html" in content_type
                    or "text/plain" in content_type
                    or "application/xhtml" in content_type
                )

                if not is_pdf and not is_text:
                    raise ValueError(f"Unsupported content type: {content_type or 'unknown'}.")

                max_bytes = max_pdf_bytes if is_pdf else _MAX_HTML_BYTES
                content_length = response.headers.get("content-length")
                if content_length and content_length.isdigit() and int(content_length) > max_bytes:
                    raise ValueError(
                        f"Remote file exceeds maximum allowed size ({max_bytes // (1024 * 1024)} MB)."
                    )

                chunks = bytearray()
                for chunk in response.iter_bytes(chunk_size=65536):
                    chunks.extend(chunk)
                    if len(chunks) > max_bytes:
                        raise ValueError(
                            f"Remote file exceeds maximum allowed size ({max_bytes // (1024 * 1024)} MB)."
                        )

                return current_url, content_type, response.encoding, bytes(chunks)

    raise ValueError("Too many redirects while fetching URL.")


def ingest_url_fast(
    raw_url: str,
    user_id: str,
    language: str = "auto",
) -> dict:
    """Fetch, sanitize, paginate, and index a web article or direct PDF URL."""
    ensure_document_source_columns()

    try:
        final_url, content_type, encoding, body_bytes = _fetch_url_safely(raw_url)
    except ValueError:
        raise
    except httpx.RequestError as exc:
        raise ValueError(f"Failed to fetch URL: {str(exc)}") from exc

    is_pdf = (
        "application/pdf" in content_type
        or final_url.lower().split("?")[0].endswith(".pdf")
    )

    if is_pdf:
        if b"%PDF-" not in body_bytes[:1024]:
            raise ValueError("Remote URL did not return a valid PDF file.")

        os.makedirs("storage/temp", exist_ok=True)
        temp_path = os.path.join("storage/temp", f"{uuid.uuid4()}.pdf")
        try:
            with open(temp_path, "wb") as f:
                f.write(body_bytes)

            filename = _safe_remote_pdf_filename(final_url)
            result = ingest_pdf_fast(temp_path, filename, user_id, language)
        except Exception:
            if os.path.exists(temp_path):
                os.remove(temp_path)
            raise

        try:
            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE documents SET source_url = %s WHERE id = %s::uuid AND user_id = %s::uuid;",
                        (final_url, result["id"], user_id),
                    )
                conn.commit()
        except Exception as exc:
            logger.warning("Failed to save source_url for remote PDF %s: %s", result["id"], exc)

        result["source_type"] = "pdf"
        result["source_url"] = final_url
        return result

    html_text = body_bytes.decode(encoding or "utf-8", errors="replace")
    title, blocks = _extract_article_from_html(html_text, final_url)
    pages = _paginate_blocks(blocks)

    all_chunks: list[dict] = []
    for page_num, page_text in pages:
        all_chunks.extend(chunk_page_text(page_text, page_num))

    if not all_chunks:
        raise ValueError("Could not extract readable article text from this webpage.")

    total_pages = len(pages)
    placeholder_summary = (
        "Executive summary is being synthesized in the background while you explore the article..."
    )

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO documents (user_id, title, total_pages, summary, source_type, source_url)
                VALUES (%s::uuid, %s, %s, %s, 'url', %s)
                RETURNING id, title, total_pages, summary, source_type, source_url, created_at;
                """,
                (user_id, title, total_pages, placeholder_summary, final_url),
            )
            doc_record = cur.fetchone()
            document_id = str(doc_record["id"])

            with cur.copy(
                "COPY document_chunks (document_id, page_number, content) FROM STDIN"
            ) as copy:
                for chunk in all_chunks:
                    copy.write_row((
                        doc_record["id"],
                        chunk["page_number"],
                        chunk["content"],
                    ))
        conn.commit()

    update_job_status(document_id, "indexing", 15, "Vectorizing web article sections...")
    worker = threading.Thread(
        target=run_background_vectorization,
        args=(document_id, user_id, title, total_pages, all_chunks, language, 15),
        daemon=True,
    )
    worker.start()

    return {
        "id": document_id,
        "title": doc_record["title"],
        "total_pages": doc_record["total_pages"],
        "chunks_indexed": len(all_chunks),
        "summary": doc_record["summary"],
        "source_type": doc_record["source_type"],
        "source_url": doc_record["source_url"],
        "created_at": doc_record["created_at"].isoformat(),
        "job": get_job_status(document_id),
    }