import hmac

from fastapi import Header, HTTPException

from app.core.config import get_settings


def require_internal_token(x_internal_token: str | None = Header(default=None)) -> None:
    """Service-to-service auth. Only the Node.js backend knows this shared secret."""
    expected = get_settings().ai_internal_token
    if not expected or len(expected) < 16:
        raise HTTPException(status_code=503, detail="AI service is not configured with an internal token")
    if not x_internal_token or not hmac.compare_digest(x_internal_token, expected):
        raise HTTPException(status_code=401, detail="Invalid internal token")
