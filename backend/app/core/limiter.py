import ipaddress
import os
from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address

_TRUST_PROXY_HEADERS = bool(
    os.getenv("TRUST_PROXY_HEADERS", "").strip().lower() in ("1", "true", "yes")
    or os.getenv("RENDER")
    or os.getenv("RENDER_SERVICE_ID")
    or os.getenv("SPACE_ID")
)


def _get_client_ip(request: Request) -> str:
    if _TRUST_PROXY_HEADERS:
        for header_name in ("cf-connecting-ip", "x-forwarded-for"):
            raw_value = request.headers.get(header_name, "").strip()
            if not raw_value:
                continue
            candidate = raw_value.split(",")[0].strip()
            try:
                ipaddress.ip_address(candidate)
                return candidate
            except ValueError:
                continue
    return get_remote_address(request)


limiter = Limiter(key_func=_get_client_ip)