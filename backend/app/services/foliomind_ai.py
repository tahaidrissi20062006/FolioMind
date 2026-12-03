import re
from dataclasses import dataclass
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from openai import OpenAI
from google import genai
from google.genai import types
from app.core.config import settings

# Primary Custom AI Engine Client (GlobalAI / FolioMind Engine)
ai_client = OpenAI(
    base_url=settings.FOLIOMIND_AI_BASE_URL,
    api_key=settings.FOLIOMIND_AI_API_KEY or "sk-global-placeholder", timeout=120.0,
)

# Optional fallback strictly for 768-dim pgvector compatibility and image OCR
_gemini_fallback = (
    genai.Client(
        api_key=settings.GEMINI_API_KEY,
        http_options=types.HttpOptions(api_version="v1beta"),
    )
    if settings.GEMINI_API_KEY
    else None
)

_EMBEDDING_CACHE: dict[str, list[float]] = {}


@dataclass
class StreamChunk:
    text: str


@dataclass
class GenerateResponse:
    text: str


def _normalize_citations(text: str) -> str:
    # Convert parenthetical page citations like (p. 12) or (ص: 12) into clickable [p. 12] badges
    text = re.sub(r"\(\s*(p\.|ص\s*:?)\s*(\d+)\s*\)", r"[\1 \2]", text)
    return text

def get_candidate_models() -> list[str]:
    return [settings.FOLIOMIND_AI_MODEL]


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
                model="gemini-3.5-flash-lite", contents=contents, config=config
            )

        completion = ai_client.chat.completions.create(
            model=settings.FOLIOMIND_AI_MODEL,
            messages=messages,
            temperature=0.05 if force_json else temperature,
            stream=False,
        )
        output = (completion.choices[0].message.content or "").strip()

        if force_json:
            output = re.sub(r"^```(?:json)?\s*|\s*```$", "", output, flags=re.IGNORECASE).strip()
            match_json = re.search(r"(\{.*\}|\[.*\])", output, flags=re.DOTALL)
            if match_json:
                output = match_json.group(1).strip()

        return GenerateResponse(text=_normalize_citations(output))

    def generate_content_stream(self, model: str = "", contents=None, config=None, **kwargs):
        messages, temperature, _, _ = _parse_contents_and_config(contents, config)
        stream = ai_client.chat.completions.create(
            model=settings.FOLIOMIND_AI_MODEL,
            messages=messages,
            temperature=temperature,
            stream=True,
        )
        for chunk in stream:
            delta = chunk.choices[0].delta.content if chunk.choices else None
            if delta:
                yield StreamChunk(text=_normalize_citations(delta))


class _UnifiedAIClient:
    def __init__(self):
        self.models = _ModelsAdapter()


client = _UnifiedAIClient()


def embed_query_fast(question: str) -> list[float] | None:
    if _gemini_fallback is None:
        return None
    cache_key = question.strip().lower()
    if cache_key in _EMBEDDING_CACHE:
        return _EMBEDDING_CACHE[cache_key]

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

    pool = ThreadPoolExecutor(max_workers=1)
    try:
        vec = pool.submit(_call_embed).result(timeout=8.0)
        pool.shutdown(wait=False)
        if len(_EMBEDDING_CACHE) > 256:
            _EMBEDDING_CACHE.clear()
        _EMBEDDING_CACHE[cache_key] = vec
        return vec
    except Exception:
        pool.shutdown(wait=False, cancel_futures=True)
        return None


def open_stream_with_fallback(
    contents: list, system_instruction: str, temperature: float = 0.25
):
    messages, temp, _, _ = _parse_contents_and_config(
        contents=contents,
        config={"temperature": temperature},
        explicit_system=system_instruction,
    )

    def _init_stream():
        stream = ai_client.chat.completions.create(
            model=settings.FOLIOMIND_AI_MODEL,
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
        future = pool.submit(_init_stream)
        first_chunk, iterator = future.result(timeout=60.0)
        pool.shutdown(wait=False)
        return settings.FOLIOMIND_AI_MODEL, first_chunk, iterator
    except Exception:
        pool.shutdown(wait=False, cancel_futures=True)
        if _gemini_fallback is not None:
            return open_general_cloud_stream(contents, system_instruction, temperature=temperature)
        raise RuntimeError(f"{settings.FOLIOMIND_AI_MODEL}: local engine unavailable and no cloud fallback configured.")


def open_general_cloud_stream(
    contents: list, system_instruction: str, temperature: float = 0.45
):
    if _gemini_fallback is None:
        return open_stream_with_fallback(contents, system_instruction, temperature=temperature)

    def _init_cloud():
        stream = _gemini_fallback.models.generate_content_stream(
            model="gemini-3.5-flash-lite",
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=temperature,
            ),
        )

        def _gen():
            for chunk in stream:
                if getattr(chunk, "text", None):
                    yield StreamChunk(text=chunk.text)

        it = _gen()
        first = next(it, None)
        return first, it

    pool = ThreadPoolExecutor(max_workers=1)
    try:
        first_chunk, iterator = pool.submit(_init_cloud).result(timeout=20.0)
        pool.shutdown(wait=False)
        return "foliomind-ai (cloud)", first_chunk, iterator
    except Exception:
        pool.shutdown(wait=False, cancel_futures=True)
        return open_stream_with_fallback(contents, system_instruction, temperature=temperature)
