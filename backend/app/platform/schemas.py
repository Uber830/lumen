"""Pydantic request/response models for the platform router."""

from __future__ import annotations

import re
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.schools.operations import DEFAULT_TRIAL_DAYS

# The shape a username has to have: lower-case letters, digits, dots,
# hyphens and underscores.
USERNAME_PATTERN = r"[a-z0-9._-]{3,40}"


class ProvisionSchoolRequest(BaseModel):
    """Body for POST /v1/platform/schools.

    The school and the administrator that will run it. The account is
    created with its PIN already set: the team hands the access card
    over and the administrator signs in with it.
    """

    school_name: str = Field(min_length=2, max_length=120)
    short_code: str = Field(min_length=2, max_length=16)
    # The plans are not managed yet: when the team does not pick one,
    # the school starts with the default plan.
    plan_code: str | None = Field(default=None, max_length=64)
    # The text the administrator signs in with.
    admin_username: str = Field(min_length=3, max_length=40)
    admin_name: str = Field(min_length=2, max_length=120)
    # The PIN the administrator types. When it is missing, the backend
    # issues one and returns it.
    admin_pin: str | None = Field(default=None, min_length=4, max_length=32)
    trial_days: int = Field(default=DEFAULT_TRIAL_DAYS, ge=1, le=365)
    # Where the school is. It is optional: a school that does not
    # report it simply does not show it.
    city: str | None = Field(default=None, max_length=120)

    @field_validator("school_name", "short_code", "admin_name")
    @classmethod
    def _strip(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @field_validator("admin_username")
    @classmethod
    def _strip_username(cls, value: str) -> str:
        value = value.strip().lower()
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
    """

    school_id: UUID
    admin_user_id: UUID
    admin_username: str
    admin_pin: str
    access_code: str


class AdminPinResponse(BaseModel):
    """A new PIN for the administrator of a school."""

    user_id: UUID
    username: str
    pin: str


__all__ = [
    "AdminPinResponse",
    "ProvisionSchoolRequest",
    "ProvisionSchoolResponse",
]
