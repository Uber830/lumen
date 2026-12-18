"""Pydantic request/response models for the platform router."""

from __future__ import annotations

import re
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.platform.admin_session import MAX_PLATFORM_SESSION_HOURS, PLATFORM_SESSION_HOURS
from app.schools.operations import DEFAULT_TRIAL_DAYS

# The shape a username has to have: lower-case letters, digits, dots,
# hyphens and underscores.
USERNAME_PATTERN = r"[a-z0-9._-]{3,40}"


class ProvisionSchoolRequest(BaseModel):
    """Body for POST /v1/platform/schools.

    The school and, when the team already knows who will run it, its
    administrator. The account is created with its PIN already set: the
    team hands the access card over and the administrator signs in with
    it.

    The administrator is optional: a school can be registered before
    the team knows who will run it. It stays closed until an
    administrator is given to it.
    """

    school_name: str = Field(min_length=2, max_length=120)
    short_code: str = Field(min_length=2, max_length=16)
    # The plans are not managed yet: when the team does not pick one,
    # the school starts with the default plan.
    plan_code: str | None = Field(default=None, max_length=64)
    # The name of the administrator. Without it, the school is created
    # without one.
    admin_name: str | None = Field(default=None, max_length=120)
    # The text the administrator signs in with. When it is missing, one
    # is built from the name.
    admin_username: str | None = Field(default=None, max_length=40)
    # The PIN the administrator types. When it is missing, the backend
    # issues one and returns it.
    admin_pin: str | None = Field(default=None, min_length=4, max_length=32)
    trial_days: int = Field(default=DEFAULT_TRIAL_DAYS, ge=1, le=365)
    # Where the school is. It is optional: a school that does not
    # report it simply does not show it.
    city: str | None = Field(default=None, max_length=120)

    @field_validator("school_name", "short_code")
    @classmethod
    def _strip(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @field_validator("admin_name")
    @classmethod
    def _strip_optional_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        return value

    @field_validator("admin_username")
    @classmethod
    def _strip_username(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip().lower()
        if not value:
            return None
        if not re.fullmatch(USERNAME_PATTERN, value):
            raise ValueError(
                "The username can only have lower-case letters, digits, dots, "
                "hyphens and underscores."
            )
        return value

    @field_validator("plan_code")
    @classmethod
    def _strip_plan(cls, value: str | None) -> str | None:
        """The plan is optional: a blank one is no plan."""
        if value is None:
            return None
        value = value.strip()
        return value or None

    @field_validator("city")
    @classmethod
    def _strip_city(cls, value: str | None) -> str | None:
        """The city is optional: a blank one is no city."""
        if value is None:
            return None
        value = value.strip()
        return value or None


class ProvisionSchoolResponse(BaseModel):
    """The school that was created and the data of access of its admin.

    These are shown once, on the screen of the creation: the code of
    the school, the username of its administrator and the PIN. The
    database keeps only the hash of the PIN.

    The administrator is None when the school was registered without
    one: it waits for the team to give it one.
    """

    school_id: UUID
    admin_user_id: UUID | None = None
    admin_username: str | None = None
    admin_pin: str | None = None
    access_code: str


class ProvisionSchoolAdminRequest(BaseModel):
    """Body for POST /v1/platform/schools/{school_id}/admin.

    The name of the administrator is what the team has. The username is
    optional: when it is missing, one is built from the name.
    """

    admin_name: str = Field(min_length=2, max_length=120)
    admin_username: str | None = Field(default=None, max_length=40)
    # The PIN the administrator types. When it is missing, the backend
    # issues one and returns it.
    admin_pin: str | None = Field(default=None, min_length=4, max_length=32)

    @field_validator("admin_name")
    @classmethod
    def _strip(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @field_validator("admin_username")
    @classmethod
    def _strip_username(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip().lower()
        if not value:
            return None
        if not re.fullmatch(USERNAME_PATTERN, value):
            raise ValueError(
                "The username can only have lower-case letters, digits, dots, "
                "hyphens and underscores."
            )
        return value


class ProvisionSchoolAdminResponse(BaseModel):
    """The account of the administrator that was just created.

    The PIN travels only in this answer: the database keeps the hash.
    """

    user_id: UUID
    username: str
    pin: str
    # The rank inside the school: principal when it is the first one,
    # secundario when the school already had one.
    admin_role: str


class AdminPinResponse(BaseModel):
    """A new PIN for the administrator of a school."""

    user_id: UUID
    username: str
    pin: str


class AdminSessionRequest(BaseModel):
    """The body of POST /v1/platform/schools/{school_id}/admin-session.

    The reason says which case the help works on: it is written in the
    audit trail with the name of the person who opened it.
    """

    reason: str = Field(min_length=4, max_length=400)
    # How long the session lasts. It is short on purpose and it ends by
    # itself.
    hours: int = Field(default=PLATFORM_SESSION_HOURS, ge=1, le=MAX_PLATFORM_SESSION_HOURS)

    @field_validator("reason")
    @classmethod
    def _strip_reason(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class PlatformSessionOut(BaseModel):
    """One help session of the platform team inside a school."""

    membership_id: UUID
    school_id: UUID
    user_id: UUID
    username: str
    full_name: str | None = None
    # When the session ends by itself.
    expires_at: datetime
    reason: str
    # activo, expirado or cerrado.
    state: str


class PlatformSessionList(BaseModel):
    """The help sessions of a school."""

    items: list[PlatformSessionOut] = Field(default_factory=list)


class DeleteSchoolRequest(BaseModel):
    """The body of DELETE /v1/platform/schools/{school_id}.

    The school is erased with everything it holds. When it carries
    data, the server answers with the figures that are about to
    disappear and asks for the confirmation.
    """

    confirm: bool = False
    reason: str | None = Field(default=None, max_length=400)


class DeleteSchoolResponse(BaseModel):
    """The school that was erased, with the figures it had."""

    school_id: UUID
    name: str
    short_code: str
    students: int = 0
    teachers: int = 0
    admins: int = 0
    courses: int = 0


__all__ = [
    "AdminPinResponse",
    "AdminSessionRequest",
    "DeleteSchoolRequest",
    "DeleteSchoolResponse",
    "PlatformSessionList",
    "PlatformSessionOut",
    "ProvisionSchoolAdminRequest",
    "ProvisionSchoolAdminResponse",
    "ProvisionSchoolRequest",
    "ProvisionSchoolResponse",
]
