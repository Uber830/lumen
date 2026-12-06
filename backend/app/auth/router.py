"""Auth router: login, refresh, logout and the password flows.

These endpoints own the identity of the application. The response shape is the one
the frontend's `SessionContext` already expects, so the frontend migration is a
matter of swapping the transport, not the contract.
"""

from __future__ import annotations

import logging
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import operations
from app.auth.attempts import (
    OUTCOME_INVALID,
    OUTCOME_LOCKED,
    OUTCOME_SUCCESS,
    count_failures,
    count_failures_by_email,
    hash_email,
    is_locked,
    lock_account,
    record_attempt,
)
from app.auth.cookies import clear_auth_cookies, set_auth_cookies
from app.auth.dependencies import REFRESH_COOKIE
from app.auth.operations import (
    IssuedSession,
    UserSession,
    authenticate,
    find_user_by_email,
    issue_password_reset_token,
    issue_session,
    load_session_context,
    reset_password,
    revoke_refresh_token,
    rotate_refresh_token,
)
from app.auth.schemas import (
    AuthResponse,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    MembershipInfo,
    MessageResponse,
    ProfileInfo,
    RefreshRequest,
    ResetPasswordRequest,
    SchoolBranding,
    SessionInfo,
    TokenPair,
    UpdateProfileRequest,
)
from app.config import get_settings
from app.core import storage
from app.core.admin_permissions import permissions_for
from app.core.context import RequestContext
from app.core.errors import (
    AccountLockedError,
    AuthenticationError,
    RateLimitedError,
)
from app.core.uploads import read_upload
from app.db.enums import SchoolRole
from app.db.models import SchoolMembership
from app.db.session import get_db
from app.deps import get_context

logger = logging.getLogger("lumen.auth")

router = APIRouter(prefix="/v1/auth", tags=["auth"])


def _client_context(request: Request) -> tuple[str | None, str | None]:
    """Extract the user agent and IP address of the caller.

    The address comes from the connection, never from a header: a client-written
    `X-Forwarded-For` would let a guesser walk away from the rate limit (uvicorn
    rewrites the peer address from that header only behind a trusted proxy).
    """
    user_agent = request.headers.get("user-agent")
    client = request.client
    return user_agent, client.host if client is not None else None


def _permissions_of(memberships: list[SchoolMembership]) -> list[str]:
    """The permissions of the caller's rank in its primary school: a teacher or a
    student gets an empty list."""
    if not memberships:
        return []
    primary = next((m for m in memberships if m.is_primary), None)
    membership = primary or memberships[0]
    if membership.role != SchoolRole.SCHOOL_ADMIN:
        return []
    return permissions_for(membership.admin_role)


def _session_info(context: UserSession) -> SessionInfo:
    """Turn the operation-level context into the API response shape."""
    profile = context.profile
    school = context.school
    return SessionInfo(
        user={"id": str(context.user_id), "email": context.email},
        profile=(
            ProfileInfo(
                id=profile.id,
                full_name=profile.full_name,
                given_name=profile.given_name,
                family_name=profile.family_name,
                phone=profile.phone,
                locale=profile.locale,
                avatar_url=profile.avatar_url,
            )
            if profile is not None
            else None
        ),
        memberships=[
            MembershipInfo(
                id=membership.id,
                school_id=membership.school_id,
                role=membership.role.value,
                admin_role=membership.admin_role.value if membership.admin_role else None,
                is_primary=membership.is_primary,
                joined_at=membership.joined_at,
            )
            for membership in context.memberships
        ],
        platform_role=context.platform_role,
        primary_school_id=context.primary_school_id,
        # The school's branding travels with the session: the app paints itself with
        # it on the first frame, with no flash of the default theme.
        school=(
            SchoolBranding(
                id=school.id,
                name=school.name,
                display_name=school.display_name,
                logo_url=school.logo_url,
                primary_color=school.primary_color,
            )
            if school is not None
            else None
        ),
        # The permissions travel with the session: the panel shows and disables what
        # the rank may do. A caller that is not an administrator of its school gets none.
        permissions=_permissions_of(context.memberships),
        current_period=context.current_period,
    )


def _token_pair(issued: IssuedSession) -> TokenPair:
    """Turn the issued session into the token response shape."""
    # `expires_at` is absolute; the lifetime itself is a configuration
    # value, so it is read from the settings rather than derived.
    from app.config import get_settings

    return TokenPair(
        access_token=issued.access_token.access_token,
        refresh_token=issued.refresh_token,
        token_type=issued.access_token.token_type,
        expires_at=issued.access_token.expires_at,
        expires_in=get_settings().access_token_ttl_seconds,
    )


@router.post("/login")
async def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> AuthResponse:
    """Exchange a password for a session.

    The response carries the access token, the refresh token and the session context
    (profile, memberships, platform role). The rate limit and the lock guard the
    door, and the message is the same for a wrong password and for an email that
    does not exist, so this endpoint cannot be used to find out who has an account.
    """
    settings = get_settings()
    user_agent, ip_address = _client_context(request)
    email_hash = hash_email(body.email, settings.jwt_secret.get_secret_value())

    # The rate limit comes first: it has to stop the work, not just
    # the answer.
    failures = await count_failures(
        session,
        email_hash=email_hash,
        ip_address=ip_address,
        window=timedelta(seconds=settings.login_rate_limit_window_seconds),
    )
    if failures >= settings.login_rate_limit_attempts:
        await record_attempt(
            session,
            email_hash=email_hash,
            ip_address=ip_address,
            outcome=OUTCOME_INVALID,
        )
        await session.commit()
        retry_after = settings.login_rate_limit_window_seconds
        raise RateLimitedError(
            "Demasiados intentos.",
            extra={"retry_after": retry_after},
            headers={"Retry-After": str(retry_after)},
        )

    try:
        user = await authenticate(session, email=body.email, password=body.password)
    except AuthenticationError:
        await record_attempt(
            session,
            email_hash=email_hash,
            ip_address=ip_address,
            outcome=OUTCOME_INVALID,
        )
        await _lock_if_needed(
            session, email=body.email, email_hash=email_hash, ip_address=ip_address
        )
        await session.commit()
        raise AuthenticationError(
            "El correo o la contraseña no coinciden.",
            code="invalid_credentials",
        ) from None

    # The lock is checked after the password: answering "locked" to a
    # wrong password would confirm that the account exists.
    if is_locked(user):
        await record_attempt(
            session,
            email_hash=email_hash,
            ip_address=ip_address,
            outcome=OUTCOME_LOCKED,
        )
        await session.commit()
        raise AccountLockedError("La cuenta está bloqueada.")

    await record_attempt(
        session,
        email_hash=email_hash,
        ip_address=ip_address,
        outcome=OUTCOME_SUCCESS,
    )

    issued = await issue_session(
        session,
        user,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    await session.commit()

    set_auth_cookies(
        response,
        access_token=issued.access_token.access_token,
        refresh_token=issued.refresh_token,
        remember_me=body.remember_me,
    )

    context = await load_session_context(session, user.id)
    return AuthResponse(
        tokens=_token_pair(issued),
        session=_session_info(context),
    )


async def _lock_if_needed(
    session: AsyncSession,
    *,
    email: str,
    email_hash: str,
    ip_address: str | None,
) -> None:
    """Lock an account that failed too many times."""
    settings = get_settings()
    user = await find_user_by_email(session, email)
    if user is None or is_locked(user):
        return

    failures = await count_failures_by_email(
        session,
        email_hash=email_hash,
        window=timedelta(minutes=settings.login_lock_minutes),
    )
    if failures >= settings.login_lock_threshold:
        await lock_account(session, user, minutes=settings.login_lock_minutes)


@router.post("/refresh")
async def refresh(
    body: RefreshRequest,
    request: Request,
    response: Response,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> AuthResponse:
    """Exchange a refresh token for a new pair.

    The old token is revoked; presenting a revoked one again revokes every session
    of that user, because it means a stale client or a replayed stolen token. The
    token comes from the body, or from the refresh cookie when the body is empty.
    """
    token = body.refresh_token or request.cookies.get(REFRESH_COOKIE) or ""
    if not token:
        raise AuthenticationError("Invalid or expired refresh token.")

    user_agent, ip_address = _client_context(request)
    try:
        issued = await rotate_refresh_token(
            session,
            token,
            user_agent=user_agent,
            ip_address=ip_address,
        )
    except AuthenticationError:
        # `rotate_refresh_token` revokes every session of the user when it sees a
        # replayed token, and that revocation has to be committed: rolling it back
        # would leave the stolen token usable.
        await session.commit()
        raise

    await session.commit()

    set_auth_cookies(
        response,
        access_token=issued.access_token.access_token,
        refresh_token=issued.refresh_token,
    )

    context = await load_session_context(session, issued.user_id)
    return AuthResponse(
        tokens=_token_pair(issued),
        session=_session_info(context),
    )


@router.post("/logout")
async def logout(
    body: LogoutRequest,
    request: Request,
    response: Response,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    """Revoke a refresh token.

    The browser cannot read the refresh cookie, so it posts an empty body: the token
    to revoke is the one the cookie carries. Logging out without a valid token is not
    an error: it already does not work.
    """
    token = body.refresh_token or request.cookies.get(REFRESH_COOKIE) or ""
    if token:
        await revoke_refresh_token(session, token)
        await session.commit()
    clear_auth_cookies(response)
    return MessageResponse(message="Sesion cerrada.")


@router.get("/me")
async def me(
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SessionInfo:
    """Return the session context of the caller: the frontend calls this on every
    page load to rebuild the signed-in state."""
    return _session_info(
        await load_session_context(session, context.user_id),
    )


@router.patch("/me")
async def update_me(
    body: UpdateProfileRequest,
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SessionInfo:
    """Update the caller's profile (and optionally their email).

    Only the fields sent are changed; an email another account already uses returns
    409.
    """
    changes = body.model_dump(exclude_unset=True)
    await operations.update_profile(session, context.user_id, changes)
    await session.commit()
    return _session_info(
        await load_session_context(session, context.user_id),
    )


@router.post("/me/avatar")
async def upload_avatar_me(
    file: Annotated[UploadFile, File()],
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SessionInfo:
    """Upload the caller's profile photo and store its path.

    The browser posts the image here; the backend writes it to the file store and
    records the path on the profile.
    """
    content = await read_upload(
        file,
        max_bytes=storage.MAX_AVATAR_BYTES,
        detail="The image exceeds the 5 MB limit.",
    )
    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The uploaded file is empty.",
        )
    avatar_path = await storage.upload_avatar(
        user_id=str(context.user_id),
        content=content,
        content_type=file.content_type or "application/octet-stream",
    )
    await operations.update_profile(session, context.user_id, {"avatar_url": avatar_path})
    await session.commit()
    return _session_info(
        await load_session_context(session, context.user_id),
    )


@router.post("/forgot-password")
async def forgot_password(
    body: ForgotPasswordRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    """Start the password-reset flow.

    The response is the same whether or not the email is registered: revealing that
    would turn this endpoint into an account enumerator.
    """
    user = await find_user_by_email(session, body.email)
    if user is not None:
        await issue_password_reset_token(session, user.id)
        await session.commit()
        # A deployment with an email provider sends the token here. The log carries the
        # id, not the address: the logs are not a list of the people who use the platform.
        logger.info("Password reset requested for user %s", user.id)

    return MessageResponse(
        message=(
            "Si el correo esta registrado, te enviaremos un enlace para restablecer la contrasena."
        )
    )


@router.post("/reset-password")
async def reset_password_endpoint(
    body: ResetPasswordRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    """Set a new password with a reset token: every session of the user is revoked,
    so a reset locks out whoever held the old password."""
    await reset_password(session, body.token, body.password)
    await session.commit()
    return MessageResponse(message="Contrasena actualizada.")


__all__ = ["router"]
