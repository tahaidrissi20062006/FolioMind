from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
import logging
import os
import re
import threading
from urllib.parse import urlparse
import httpx
from openai import OpenAI
from google import genai
from google.genai import types
from app.core.config import settings

logger = logging.getLogger(__name__)

GEMINI_MODEL = (os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite").strip()

_BASE_URL = (getattr(settings, "FOLIOMIND_AI_BASE_URL", "") or "").strip()
_AI_MODEL = (getattr(settings, "FOLIOMIND_AI_MODEL", "") or "foliomind-ai").strip()
_AI_API_KEY = (getattr(settings, "FOLIOMIND_AI_API_KEY", "") or "").strip() or "sk-global-placeholder"

_CODE_SPLIT_RE = re.compile(r"(```[\s\S]*?```|`[^`\n]+`)")
_PAREN_CITE_RE = re.compile(
    r"\(\s*(p\.|page|ص)\s*:?\s*(\d+(?:\s*[,،]\s*(?:(?:p\.|page|ص)\s*:?\s*)?\d+)*)\s*\)",
    flags=re.IGNORECASE,
)
_DUP_BRACKET_CITE_RE = re.compile(
    r"(\[(?:p\.?|page|ص)\s*:?\s*\d+\])(?:\s*\1)+",
    flags=re.IGNORECASE,
)


def _is_local_base_url(url: str) -> bool:
    if not url:
        return True
    host = (urlparse(url).hostname or "").lower()
    return host in ("localhost", "127.0.0.1", "0.0.0.0", "::1", "host.docker.internal")


_IS_CLOUD_HOST = bool(
    os.getenv("RENDER")
    or os.getenv("RENDER_SERVICE_ID")
    or os.getenv("SPACE_ID")
)
_FORCE_CLOUD_AI = os.getenv("FORCE_CLOUD_AI", "").strip().lower() in ("1", "true", "yes")

# Gemini cloud engine (used for embeddings, OCR, General AI, and cloud fallback/routing)
_gemini_fallback = (
    genai.Client(
        api_key=settings.GEMINI_API_KEY,
        http_options=types.HttpOptions(api_version="v1beta"),
    )
    if getattr(settings, "GEMINI_API_KEY", None)
    else None
)

# Skip unreachable localhost endpoints automatically on Render / HF Spaces
_PREFER_CLOUD_ONLY = _gemini_fallback is not None and (
    _FORCE_CLOUD_AI
    or not _BASE_URL
    or (_IS_CLOUD_HOST and _is_local_base_url(_BASE_URL))
)

# Fast connect timeout + zero retries so local outages fall back in ~3s instead of hanging 120s+
ai_client = (
    OpenAI(
        base_url=_BASE_URL,
        api_key=_AI_API_KEY,
        timeout=httpx.Timeout(connect=3.0, read=120.0, write=15.0, pool=5.0),
        max_retries=0,
    )
    if (_BASE_URL and not _PREFER_CLOUD_ONLY)
    else None
)

_EMBED_CACHE_MAX = 256
_EMBEDDING_CACHE: OrderedDict[str, list[float]] = OrderedDict()
_EMBED_CACHE_LOCK = threading.Lock()
_EMBED_EXECUTOR = ThreadPoolExecutor(max_workers=4)


@dataclass
class StreamChunk:
    text: str


@dataclass
class GenerateResponse:
    text: str


def _replace_paren_citation(match: re.Match) -> str:
    raw_marker = match.group(1).strip()
    label = "ص:" if raw_marker == "ص" else "p."
    numbers = re.findall(r"\d+", match.group(2))
    unique_nums: list[str] = []
    for num in numbers:
        if num not in unique_nums:
            unique_nums.append(num)
    return " ".join(f"[{label} {n}]" for n in unique_nums)


def normalize_citations_safe(text: str) -> str:
    """Convert parenthetical page citations into clickable [p. N] badges outside code blocks."""
    if not text:
        return text
    segments = _CODE_SPLIT_RE.split(text)
    normalized_parts: list[str] = []
    for seg in segments:
        if not seg:
            continue
        if (seg.startswith("```") and seg.endswith("```")) or (
            seg.startswith("`") and seg.endswith("`")
        ):
            normalized_parts.append(seg)
            continue
        updated = _PAREN_CITE_RE.sub(_replace_paren_citation, seg)
        updated = _DUP_BRACKET_CITE_RE.sub(r"\1", updated)
        normalized_parts.append(updated)
    return "".join(normalized_parts)


def _normalize_citations(text: str) -> str:
    return normalize_citations_safe(text)


def _clean_json_output(output: str) -> str:
    cleaned = (output or "").strip()
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.IGNORECASE).strip()
    match_json = re.search(r"(\{.*\}|\[.*\])", cleaned, flags=re.DOTALL)
    if match_json:
        return match_json.group(1).strip()
    return cleaned


def get_candidate_models() -> list[str]:
    return [GEMINI_MODEL] if _PREFER_CLOUD_ONLY else [_AI_MODEL]


def _parse_contents_and_config(contents, config=None, explicit_system: str = ""):
    system_parts: list[str] = []
    if explicit_system:
        system_parts.append(explicit_system)

    temperature = 0.2
    force_json = False
    has_binary_media = False

    if config is not None:
        sys_inst = getattr(config, "system_instruction", None)
        if sys_inst is None and isinstance(config, dict):
            sys_inst = config.get("system_instruction")
        if sys_inst:
            system_parts.append(str(sys_inst))

        temp_val = getattr(config, "temperature", None)
        if temp_val is None and isinstance(config, dict):
            temp_val = config.get("temperature")
        if temp_val is not None:
            temperature = float(temp_val)

        mime_type = getattr(config, "response_mime_type", None)
        if mime_type is None and isinstance(config, dict):
            mime_type = config.get("response_mime_type")
        if mime_type == "application/json":
            force_json = True
            system_parts.append(
                "CRITICAL OUTPUT RULE: Output ONLY valid raw JSON. Do not include markdown fences or extra commentary."
            )

    messages: list[dict[str, str]] = []
    if system_parts:
        messages.append({"role": "system", "content": "\n\n".join(system_parts)})

    if isinstance(contents, str):
        messages.append({"role": "user", "content": contents})
    elif isinstance(contents, list):
        for item in contents:
            if isinstance(item, str):
                messages.append({"role": "user", "content": item})
            elif isinstance(item, dict):
                role = "assistant" if item.get("role") == "model" else item.get("role", "user")
                parts = item.get("parts", [])
                text_buf = []
                for p in parts:
                    if isinstance(p, str):
                        text_buf.append(p)
                    elif isinstance(p, dict) and "text" in p:
                        text_buf.append(p["text"])
                    else:
                        has_binary_media = True
                if text_buf:
                    messages.append({"role": role, "content": "\n".join(text_buf)})
            else:
                raw_role = getattr(item, "role", "user") or "user"
                role = "assistant" if raw_role == "model" else raw_role
                parts = getattr(item, "parts", None)
                if parts:
                    text_buf = []
                    for p in parts:
                        p_text = getattr(p, "text", None)
                        if p_text:
                            text_buf.append(p_text)
                        elif getattr(p, "inline_data", None) or getattr(p, "file_data", None):
                            has_binary_media = True
                    if text_buf:
                        messages.append({"role": role, "content": "\n".join(text_buf)})
                elif getattr(item, "text", None):
                    messages.append({"role": role, "content": item.text})
                elif getattr(item, "inline_data", None):
                    has_binary_media = True

    if not any(m["role"] != "system" for m in messages):
        messages.append({"role": "user", "content": str(contents)})

    return messages, temperature, force_json, has_binary_media


def _gemini_generate_content(contents, config=None, force_json: bool = False) -> GenerateResponse:
    if _gemini_fallback is None:
        raise RuntimeError("GEMINI_API_KEY is required for cloud AI generation.")
    res = _gemini_fallback.models.generate_content(
        model=GEMINI_MODEL,
        contents=contents,
        config=config,
    )
    output = (getattr(res, "text", None) or "").strip()
    if force_json:
        return GenerateResponse(text=_clean_json_output(output))
    return GenerateResponse(text=_normalize_citations(output))


def _gemini_stream(contents, config=None):
    if _gemini_fallback is None:
        raise RuntimeError("GEMINI_API_KEY is required for cloud AI streaming.")
    stream = _gemini_fallback.models.generate_content_stream(
        model=GEMINI_MODEL,
        contents=contents,
        config=config,
    )
    for chunk in stream:
        text = getattr(chunk, "text", None)
        if text:
            yield StreamChunk(text=_normalize_citations(text))


class _ModelsAdapter:
    def list(self):
        return []

    def embed_content(self, *args, **kwargs):
        if _gemini_fallback is None:
            raise RuntimeError("GEMINI_API_KEY is required for 768-dim vector compatibility.")
        return _gemini_fallback.models.embed_content(*args, **kwargs)

    def generate_content(self, model: str = "", contents=None, config=None, **kwargs):
        messages, temperature, force_json, has_binary_media = _parse_contents_and_config(contents, config)

        if has_binary_media and _gemini_fallback is not None:
            return _gemini_fallback.models.generate_content(
                model=GEMINI_MODEL,
                contents=contents,
                config=config,
            )

        if _PREFER_CLOUD_ONLY or ai_client is None:
            return _gemini_generate_content(contents, config=config, force_json=force_json)

        try:
            completion = ai_client.chat.completions.create(
                model=_AI_MODEL,
                messages=messages,
                temperature=0.05 if force_json else temperature,
                stream=False,
            )
            output = (completion.choices[0].message.content or "").strip()
            if force_json:
                return GenerateResponse(text=_clean_json_output(output))
            return GenerateResponse(text=_normalize_citations(output))
        except Exception as exc:
            if _gemini_fallback is not None:
                logger.warning("Primary AI engine failed (%s); falling back to Gemini.", exc)
                return _gemini_generate_content(contents, config=config, force_json=force_json)
            raise

    def generate_content_stream(self, model: str = "", contents=None, config=None, **kwargs):
        messages, temperature, _, _ = _parse_contents_and_config(contents, config)

        if _PREFER_CLOUD_ONLY or ai_client is None:
            yield from _gemini_stream(contents, config=config)
            return

        yielded_any = False
        try:
            stream = ai_client.chat.completions.create(
                model=_AI_MODEL,
                messages=messages,
                temperature=temperature,
                stream=True,
            )
            for chunk in stream:
                delta = chunk.choices[0].delta.content if chunk.choices else None
                if delta:
                    yielded_any = True
                    yield StreamChunk(text=_normalize_citations(delta))
        except Exception as exc:
            if not yielded_any and _gemini_fallback is not None:
                logger.warning("Primary AI stream failed (%s); falling back to Gemini.", exc)
                yield from _gemini_stream(contents, config=config)
                return
            raise


class _UnifiedAIClient:
    def __init__(self):
        self.models = _ModelsAdapter()


client = _UnifiedAIClient()


def embed_query_fast(question: str) -> list[float] | None:
    if _gemini_fallback is None:
        return None
    cache_key = question.strip().lower()
    if not cache_key:
        return None

    with _EMBED_CACHE_LOCK:
        cached = _EMBEDDING_CACHE.get(cache_key)
        if cached is not None:
            _EMBEDDING_CACHE.move_to_end(cache_key)
            return cached

    def _call_embed():
        res = _gemini_fallback.models.embed_content(
            model="gemini-embedding-001",
            contents=question,
            config=types.EmbedContentConfig(
                task_type="RETRIEVAL_QUERY",
                output_dimensionality=768,
            ),
        )
        return res.embeddings[0].values

    future = _EMBED_EXECUTOR.submit(_call_embed)
    try:
        vec = future.result(timeout=8.0)
        with _EMBED_CACHE_LOCK:
            _EMBEDDING_CACHE[cache_key] = vec
            _EMBEDDING_CACHE.move_to_end(cache_key)
            while len(_EMBEDDING_CACHE) > _EMBED_CACHE_MAX:
                _EMBEDDING_CACHE.popitem(last=False)
        return vec
    except Exception:
        future.cancel()
        return None


def _try_local_stream(contents: list, system_instruction: str, temperature: float):
    if ai_client is None:
        raise RuntimeError("Local AI engine is disabled in this environment.")

    messages, temp, _, _ = _parse_contents_and_config(
        contents=contents,
        config={"temperature": temperature},
        explicit_system=system_instruction,
    )

    def _init_stream():
        stream = ai_client.chat.completions.create(
            model=_AI_MODEL,
            messages=messages,
            temperature=temp,
            stream=True,
        )

        def _chunk_generator():
            for chunk in stream:
                delta = chunk.choices[0].delta.content if chunk.choices else None
                if delta:
                    yield StreamChunk(text=_normalize_citations(delta))

        it = _chunk_generator()
        first = next(it, None)
        return first, it

    pool = ThreadPoolExecutor(max_workers=1)
    try:
        first_chunk, iterator = pool.submit(_init_stream).result(timeout=45.0)
        pool.shutdown(wait=False)
        return _AI_MODEL, first_chunk, iterator
    except Exception:
        pool.shutdown(wait=False, cancel_futures=True)
        raise


def _try_cloud_stream(contents: list, system_instruction: str, temperature: float):
    if _gemini_fallback is None:
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    def _init_cloud():
        stream = _gemini_fallback.models.generate_content_stream(
            model=GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=temperature,
            ),
        )

        def _gen():
            for chunk in stream:
                text = getattr(chunk, "text", None)
                if text:
                    yield StreamChunk(text=_normalize_citations(text))

        it = _gen()
        first = next(it, None)
        return first, it

    pool = ThreadPoolExecutor(max_workers=1)
    try:
        first_chunk, iterator = pool.submit(_init_cloud).result(timeout=25.0)
        pool.shutdown(wait=False)
        return "foliomind-ai (cloud)", first_chunk, iterator
    except Exception:
        pool.shutdown(wait=False, cancel_futures=True)
        raise


def open_stream_with_fallback(
    contents: list, system_instruction: str, temperature: float = 0.25
):
    if _PREFER_CLOUD_ONLY:
        return _try_cloud_stream(contents, system_instruction, temperature)

    try:
        return _try_local_stream(contents, system_instruction, temperature)
    except Exception as exc:
        if _gemini_fallback is not None:
            logger.warning("Local stream unavailable (%s); switching to Gemini cloud.", exc)
            return _try_cloud_stream(contents, system_instruction, temperature)
        raise RuntimeError(f"{_AI_MODEL}: local engine unavailable and no cloud fallback configured.")


def open_general_cloud_stream(
    contents: list, system_instruction: str, temperature: float = 0.45
):
    if _gemini_fallback is not None:
        try:
            return _try_cloud_stream(contents, system_instruction, temperature)
        except Exception as exc:
            if ai_client is not None and not _PREFER_CLOUD_ONLY:
                logger.warning("Cloud stream failed (%s); falling back to local engine.", exc)
                return _try_local_stream(contents, system_instruction, temperature)
            raise
    return _try_local_stream(contents, system_instruction, temperature)