"""Cookie helpers for the auth endpoints.

Tokens live in httpOnly cookies, so an XSS cannot read them; the browser sends
them with `credentials: "include"`, and server functions forward them as an
`Authorization: Bearer` header, which is why the API accepts both. `SameSite=Lax`
is enough because the frontend and the API are on the same site. The refresh
cookie is scoped to `/v1/auth`: it only travels where it is exchanged or revoked.
"""

from __future__ import annotations

from fastapi import Response

from app.config import Settings, get_settings

ACCESS_COOKIE_PATH = "/"
REFRESH_COOKIE_PATH = "/v1/auth"


def _secure(cfg: Settings) -> bool:
    """Whether the cookies may only travel over HTTPS: everything but local
    development is served over HTTPS, so staging gets the flag too."""
    return cfg.environment != "development"


def set_auth_cookies(
    response: Response,
    *,
    access_token: str,
    refresh_token: str,
    remember_me: bool = False,
    settings: Settings | None = None,
) -> None:
    """Store the tokens in the browser's cookies.

    `remember_me` decides how long the browser keeps them, not how long the
    server honours them: the refresh token expires on its own schedule either way.
    """
    cfg = settings or get_settings()
    secure = _secure(cfg)
    # An empty domain means a host-only cookie, which is the default.
    domain = cfg.cookie_domain or None

    response.set_cookie(
        key="lumen_access",
        value=access_token,
        max_age=cfg.access_token_ttl_seconds if remember_me else None,
        httponly=True,
        samesite="lax",
        secure=secure,
        path=ACCESS_COOKIE_PATH,
        domain=domain,
    )
    response.set_cookie(
        key="lumen_refresh",
        value=refresh_token,
        max_age=cfg.refresh_token_ttl_seconds if remember_me else None,
        httponly=True,
        samesite="lax",
        secure=secure,
        path=REFRESH_COOKIE_PATH,
        domain=domain,
    )


def clear_auth_cookies(response: Response, *, settings: Settings | None = None) -> None:
    """Remove the tokens from the browser's cookies.

    The deletion must carry the same attributes they were set with, or the browser
    keeps the original cookie and the session stays alive.
    """
    cfg = settings or get_settings()
    secure = _secure(cfg)
    domain = cfg.cookie_domain or None

    response.delete_cookie(
        key="lumen_access",
        path=ACCESS_COOKIE_PATH,
        domain=domain,
        secure=secure,
        httponly=True,
        samesite="lax",
    )
    response.delete_cookie(
        key="lumen_refresh",
        path=REFRESH_COOKIE_PATH,
        domain=domain,
        secure=secure,
        httponly=True,
        samesite="lax",
    )


__all__ = ["ACCESS_COOKIE_PATH", "REFRESH_COOKIE_PATH", "clear_auth_cookies", "set_auth_cookies"]
