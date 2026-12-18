"""Pydantic request/response models for the auth router.

These are the contract between the backend and the frontend.

Error responses use the shape the frontend already knows how to read:

    {"detail": "<human readable message>", "code": "<machine code>"}

The `code` is stable and can be branched on; the `detail` is meant to
be shown to the user.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class LoginRequest(BaseModel):
    """Body for POST /v1/auth/login.

    Two credentials: the username that says who the person is and the
    PIN that says it is really them. The school is not asked for: the
    scope of the session comes from the memberships of the person, so
    the username is enough to know where they enter.
    """

    username: str = Field(min_length=1, max_length=40)
    pin: str = Field(min_length=1, max_length=32)
    # Keep the session in this browser. It does not make the refresh
    # token last longer: it only stops the browser from forgetting it.
    remember_me: bool = False

    @field_validator("username")
    @classmethod
    def _strip_username(cls, value: str) -> str:
        return value.strip().lower()


class RefreshRequest(BaseModel):
    """Body for POST /v1/auth/refresh.

    The refresh token may be empty: the browser sends it in an
    httpOnly cookie it cannot read, so it posts an empty body and the
    endpoint falls back to the cookie.
    """

    refresh_token: str = Field(default="", max_length=512)


class LogoutRequest(BaseModel):
    """Body for POST /v1/auth/logout.

    The refresh token is optional: logging out without it revokes
    every session of the caller.
    """

    refresh_token: str | None = Field(default=None, max_length=512)
    all_sessions: bool = False


class TokenPair(BaseModel):
    """An access token plus the refresh token that renews it."""

    access_token: str
    refresh_token: str
    token_type: str = "Bearer"
    expires_at: datetime
    expires_in: int = Field(description="Access token lifetime in seconds.")


class MembershipInfo(BaseModel):
    """One of the schools a user belongs to."""

    id: UUID
    school_id: UUID
    role: str
    # The rank of an administrator: principal or secundario. It is
    # None for teachers and students.
    admin_role: str | None = None
    is_primary: bool
    joined_at: datetime
    # True when the membership is a help session of the platform team
    # inside the school: it is not part of the team of the school.
    platform_session: bool = False
    # When the temporary membership ends by itself.
    expires_at: datetime | None = None


class ProfileInfo(BaseModel):
    """The domain profile of a user."""

    id: UUID
    full_name: str
    given_name: str | None = None
    family_name: str | None = None
    phone: str | None = None
    locale: str = "es-CO"
    avatar_url: str | None = None


class UpdateProfileRequest(BaseModel):
    """Body for PATCH /v1/auth/me.

    Every field is optional: only the ones actually sent are written,
    which is why the handler reads ``model_dump(exclude_unset=True)``
    rather than the attributes. A sent ``null`` clears the field; an
    omitted field leaves it untouched.

    ``username`` lives on the user and is how the person signs in, so it
    is guarded for uniqueness. ``avatar_url`` is set by the avatar
    upload flow after the image lands in the file store.
    """

    full_name: str | None = Field(default=None, max_length=120)
    given_name: str | None = Field(default=None, max_length=120)
    family_name: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=40)
    avatar_url: str | None = Field(default=None, max_length=2048)
    username: str | None = Field(default=None, max_length=40)

    @field_validator("full_name", "given_name", "family_name", "phone")
    @classmethod
    def _trim_to_none(cls, value: str | None) -> str | None:
        """Trim whitespace; an empty string becomes null (cleared)."""
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None

    @field_validator("username")
    @classmethod
    def _trim_username(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip().lower()
        return trimmed or None


class SchoolBranding(BaseModel):
    """The branding of the caller's school.

    It travels with the session so the app can paint itself with the
    school's colour and show its logo on the first frame, instead of
    using the default theme and repainting a second later.
    """

    id: UUID
    name: str
    display_name: str | None = None
    logo_url: str | None = None
    primary_color: str | None = None


class SessionInfo(BaseModel):
    """The full context the frontend needs after signing in."""

    user: dict[str, Any]
    profile: ProfileInfo | None = None
    memberships: list[MembershipInfo] = Field(default_factory=list)
    platform_role: str | None = None
    primary_school_id: UUID | None = None
    # The branding of the primary school, when the caller belongs to one.
    school: SchoolBranding | None = None
    # The permissions of the caller in its primary school. The
    # frontend receives them and never decides on its own what the
    # rank may do.
    permissions: list[str] = Field(default_factory=list)
    # The academic period the school is in. The top bar shows it as the
    # context of the session.
    current_period: str | None = None


class AuthResponse(BaseModel):
    """The response of login and refresh."""

    tokens: TokenPair
    session: SessionInfo


class MessageResponse(BaseModel):
    """A simple acknowledgement with no payload."""

    message: str


class PinResponse(BaseModel):
    """A PIN that has just been issued.

    The plaintext travels only here: the database keeps the hash. The
    person who receives it writes it down (or prints it) because it is
    not shown again.
    """

    pin: str


__all__ = [
    "AuthResponse",
    "LoginRequest",
    "LogoutRequest",
    "MembershipInfo",
    "MessageResponse",
    "PinResponse",
    "ProfileInfo",
    "RefreshRequest",
    "SessionInfo",
    "TokenPair",
    "UpdateProfileRequest",
]
