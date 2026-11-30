import ipaddress
import os
import re
import socket
import threading
import uuid
from urllib.parse import unquote, urlparse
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
    except Exception:
        pass


def validate_public_url(raw_url: str) -> str:
    """Validate URL format and block private/loopback IP addresses (SSRF protection)."""
    url = raw_url.strip()
    if not url:
        raise ValueError("URL cannot be empty.")
    if not re.match(r"^https?://", url, flags=re.IGNORECASE):
        url = f"https://{url}"

    parsed = urlparse(url)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.hostname:
        raise ValueError("Invalid URL. Please provide a valid http:// or https:// address.")

    hostname = parsed.hostname.lower()
    if hostname in ("localhost", "0.0.0.0") or hostname.endswith(".local"):
        raise ValueError("Local or internal network URLs are not permitted.")

    try:
        addr_infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror as exc:
        raise ValueError(f"Could not resolve domain '{hostname}'.") from exc

    for info in addr_infos:
        ip_str = info[4][0]
        try:
            ip_obj = ipaddress.ip_address(ip_str)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_reserved
                or ip_obj.is_multicast
            ):
                raise ValueError("Access to private or internal IP ranges is blocked.")
        except ValueError as ve:
            if "blocked" in str(ve):
                raise
            continue

    return url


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


def ingest_url_fast(
    raw_url: str,
    user_id: str,
    language: str = "auto",
) -> dict:
    """Fetch, sanitize, paginate, and index a web article or direct PDF URL."""
    ensure_document_source_columns()
    clean_url = validate_public_url(raw_url)

    try:
        with httpx.Client(
            timeout=25.0,
            follow_redirects=True,
            headers=BROWSER_HEADERS,
        ) as client:
            response = client.get(clean_url)
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise ValueError(f"Website returned HTTP {exc.response.status_code}.") from exc
    except Exception as exc:
        raise ValueError(f"Failed to fetch URL: {str(exc)}") from exc

    final_url = str(response.url)
    validate_public_url(final_url)

    content_type = response.headers.get("content-type", "").lower()

    # If the URL points directly to a PDF file, route seamlessly through PDF ingestion
    if "application/pdf" in content_type or final_url.lower().split("?")[0].endswith(".pdf"):
        max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
        if len(response.content) > max_bytes:
            raise ValueError(f"Remote PDF exceeds maximum size ({settings.MAX_UPLOAD_MB} MB).")

        os.makedirs("storage/temp", exist_ok=True)
        temp_path = os.path.join("storage/temp", f"{uuid.uuid4()}.pdf")
        with open(temp_path, "wb") as f:
            f.write(response.content)

        filename = unquote(urlparse(final_url).path.split("/")[-1]) or "Remote_Document.pdf"
        if not filename.lower().endswith(".pdf"):
            filename += ".pdf"

        result = ingest_pdf_fast(temp_path, filename, user_id, language)
        try:
            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE documents SET source_url = %s WHERE id = %s::uuid;",
                        (final_url, result["id"]),
                    )
                conn.commit()
        except Exception:
            pass
        result["source_type"] = "pdf"
        result["source_url"] = final_url
        return result

    if "text/html" not in content_type and "text/plain" not in content_type and "application/xhtml" not in content_type:
        raise ValueError(f"Unsupported content type: {content_type or 'unknown'}.")

    title, blocks = _extract_article_from_html(response.text, final_url)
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