"""Domain exceptions and their HTTP mapping.

Routers raise these instead of `HTTPException`; the handler in `main.py` turns
them into responses, so the error format is the same everywhere. 404 covers a
missing resource and one the caller may not know about alike, so probing another
tenant's ids returns 404 rather than 403.
"""

from __future__ import annotations

from typing import Any


class AppError(Exception):
    """Base class for every domain error."""

    status_code: int = 400
    code: str = "bad_request"

    def __init__(
        self,
        detail: str,
        *,
        code: str | None = None,
        status_code: int | None = None,
        extra: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(detail)
        self.detail = detail
        if code is not None:
            self.code = code
        if status_code is not None:
            self.status_code = status_code
        self.extra = extra or {}
        self.headers = headers or {}

    def to_payload(self) -> dict[str, Any]:
        """The JSON body sent to the client."""
        payload: dict[str, Any] = {"detail": self.detail, "code": self.code}
        payload.update(self.extra)
        return payload


class AuthenticationError(AppError):
    """The caller could not be authenticated."""

    status_code = 401
    code = "unauthorized"


class AccountLockedError(AppError):
    """The account exists but is locked.

    Only raised once the password has been verified: "locked" as an answer to a
    wrong password would confirm that the account exists.
    """

    status_code = 423
    code = "account_locked"


class RateLimitedError(AppError):
    """Too many attempts. The response carries `Retry-After`."""

    status_code = 429
    code = "rate_limited"


class PermissionError_(AppError):
    """The caller is authenticated but lacks the required role."""

    status_code = 403
    code = "forbidden"


# Exported under a non-conflicting name: `PermissionError` shadows the builtin.
ForbiddenError = PermissionError_


class NotFoundError(AppError):
    """The resource does not exist, or is invisible to the caller."""

    status_code = 404
    code = "not_found"


class ConflictError(AppError):
    """The request conflicts with the current state."""

    status_code = 409
    code = "conflict"


class PayloadTooLargeError(AppError):
    """The request body is larger than the endpoint accepts."""

    status_code = 413
    code = "payload_too_large"


class ValidationError(AppError):
    """The payload is semantically invalid."""

    status_code = 422
    code = "unprocessable_entity"


class ServiceUnavailableError(AppError):
    """The service cannot serve the request: configuration or infrastructure, not
    the caller. A retry may work."""

    status_code = 503
    code = "service_unavailable"


__all__ = [
    "AccountLockedError",
    "AppError",
    "AuthenticationError",
    "ConflictError",
    "ForbiddenError",
    "NotFoundError",
    "PayloadTooLargeError",
    "PermissionError_",
    "RateLimitedError",
    "ServiceUnavailableError",
    "ValidationError",
]
