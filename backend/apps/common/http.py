from urllib.parse import urlparse

from django.conf import settings
from rest_framework.exceptions import PermissionDenied


def allowed_frontend_origins() -> set[str]:
    allowed = set(settings.CORS_ALLOWED_ORIGINS) | set(settings.CSRF_TRUSTED_ORIGINS)
    allowed.add(settings.FRONTEND_URL.rstrip("/"))
    return allowed


def verify_origin(request):
    """Allow cookie-authenticated requests only from configured frontend origins."""
    origin = request.headers.get("Origin") or request.headers.get("Referer")
    if not origin:
        return
    parsed = urlparse(origin)
    base = f"{parsed.scheme}://{parsed.netloc}"
    if base not in allowed_frontend_origins():
        raise PermissionDenied("Origin not allowed.")


def frontend_url_for(request=None) -> str:
    """Frontend base URL for links, preferring the caller's own origin when it is allowed.

    This keeps shareable links on the same host the browser is using (for example
    http://127.0.0.1:3000 instead of http://localhost:3000), so an invite link does not switch
    origins and lose the session cookie.
    """
    origin = request.headers.get("Origin") if request is not None else None
    if origin:
        parsed = urlparse(origin)
        base = f"{parsed.scheme}://{parsed.netloc}"
        if base in allowed_frontend_origins():
            return base
    return settings.FRONTEND_URL.rstrip("/")


def client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")
