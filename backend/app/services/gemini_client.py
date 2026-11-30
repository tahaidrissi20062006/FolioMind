from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from google import genai
from google.genai import types
from app.core.config import settings

client = genai.Client(
    api_key=settings.GEMINI_API_KEY,
    http_options=types.HttpOptions(api_version="v1beta"),
)

PRIORITY_MODELS = [
    "gemini-flash-lite-latest",
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
]

EXCLUDED_KEYWORDS = (
    "embedding",
    "imagen",
    "veo",
    "tts",
    "audio",
    "robotics",
    "computer-use",
    "deep-research",
    "aqa",
)

_CACHED_MODELS: list[str] | None = None
_EMBEDDING_CACHE: dict[str, list[float]] = {}


def get_candidate_models() -> list[str]:
    global _CACHED_MODELS
    if _CACHED_MODELS is not None:
        return _CACHED_MODELS

    def _fetch_models() -> list[str]:
        found: list[str] = []
        for m in client.models.list():
            raw_name = getattr(m, "name", "") or ""
            short_name = raw_name.replace("models/", "")
            lower_name = short_name.lower()

            if any(bad in lower_name for bad in EXCLUDED_KEYWORDS):
                continue

            methods = (
                getattr(m, "supported_actions", None)
                or getattr(m, "supported_generation_methods", None)
                or []
            )
            if methods and "generateContent" not in methods:
                continue

            if "flash" in lower_name:
                found.append(short_name)
        return found

    discovered: list[str] = []
    pool = ThreadPoolExecutor(max_workers=1)
    try:
        discovered = pool.submit(_fetch_models).result(timeout=5.0)
        pool.shutdown(wait=False)
    except Exception:
        pool.shutdown(wait=False, cancel_futures=True)
        discovered = []

    if discovered:
        ordered = [m for m in PRIORITY_MODELS if m in discovered]
        for m in discovered:
            if m not in ordered:
                ordered.append(m)
        _CACHED_MODELS = ordered
    else:
        _CACHED_MODELS = list(PRIORITY_MODELS)

    return _CACHED_MODELS


def embed_query_fast(question: str) -> list[float] | None:
    cache_key = question.strip().lower()
    if cache_key in _EMBEDDING_CACHE:
        return _EMBEDDING_CACHE[cache_key]

    def _call_embed():
        res = client.models.embed_content(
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
    attempt_errors: list[str] = []

    for model_name in get_candidate_models():
        def _init_stream(m_name: str):
            stream = client.models.generate_content_stream(
                model=m_name,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=temperature,
                ),
            )
            it = iter(stream)
            first = next(it, None)
            return first, it

        pool = ThreadPoolExecutor(max_workers=1)
        try:
            future = pool.submit(_init_stream, model_name)
            first_chunk, iterator = future.result(timeout=12.0)
            pool.shutdown(wait=False)
            return model_name, first_chunk, iterator
        except FuturesTimeoutError:
            pool.shutdown(wait=False, cancel_futures=True)
            attempt_errors.append(f"{model_name}: timeout after 12s")
            continue
        except Exception as e:
            pool.shutdown(wait=False, cancel_futures=True)
            attempt_errors.append(f"{model_name}: {str(e)}")
            continue

    raise RuntimeError(" | ".join(attempt_errors) or "No active Gemini models available.")