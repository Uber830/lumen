"""Pydantic request/response models for the users router.

A person is created with a username and a PIN. The PIN travels only
in the answer: it is shown once, so the administrator can print it on
the card the person carries. The email is optional and it is only a
contact address: it is not used to sign in.
"""

from __future__ import annotations

import re
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator

# The role of a member: the same enum the models and the database use.
from app.db.enums import SchoolRole


class UserInvitationRequest(BaseModel):
    """Body for POST /v1/users/invitations.

    ``school_id`` is optional: it defaults to the requester's primary
    school, where the requester must be a school_admin.
    """

    # The text the person signs in with. It is unique in the platform.
    username: str = Field(min_length=3, max_length=40)
    # The PIN the person types. When it is missing, the backend issues
    # one and returns it.
    pin: str | None = Field(default=None, min_length=4, max_length=32)
    # The contact address, when the school knows it. It is not the way
    # the person signs in.
    email: EmailStr | None = None
    full_name: str = Field(min_length=2, max_length=120)
    role: SchoolRole
    school_id: UUID | None = None
    is_primary: bool = True
    # A student without a course has no material to see.
    course_ids: list[UUID] | None = None
    # The assignment gives the teacher access to the subject's material.
    course_subject_ids: list[UUID] | None = None

    @field_validator("full_name")
    @classmethod
    def _strip_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("full_name must not be blank")
        return value

    @field_validator("username")
    @classmethod
    def _strip_username(cls, value: str) -> str:
        value = value.strip().lower()
        if not value:
            raise ValueError("username must not be blank")
        if not re.fullmatch(r"[a-z0-9._-]{3,40}", value):
            raise ValueError(
                "The username can only have lower-case letters, digits, dots, "
                "hyphens and underscores."
            )
        return value


class UserInvitationResponse(BaseModel):
    """The account that was created, with the PIN to hand over."""

    user_id: UUID
    username: str
    email: EmailStr | None = None
    role: SchoolRole
    school_id: UUID
    membership_id: UUID
    # The PIN of the new account, in clear. It is not stored: the
    # database keeps the hash. The administrator hands it over.
    pin: str


class BulkInvitationsRequest(BaseModel):
    """Body for POST /v1/users/bulk-upload: one member per row.

    Failures are reported per row; the rest of the batch still runs.
    """

    invitations: list[UserInvitationRequest] = Field(min_length=1, max_length=500)


class BulkInvitationFailure(BaseModel):
    index: str
    username: str | None = None
    error: str


class BulkInvitationsResponse(BaseModel):
    created: list[UserInvitationResponse]
    failures: list[BulkInvitationFailure]


class MembershipUpdate(BaseModel):
    """Body for PATCH /v1/users/memberships/{membership_id}.

    Only ``revoked`` is supported: true deactivates, false reactivates.
    """

    revoked: bool


class MembershipResponse(BaseModel):
    membership_id: UUID
    school_id: UUID
    user_id: UUID
    role: SchoolRole
    revoked: bool


class MemberPinResponse(BaseModel):
    """The PIN of a member, issued again.

    The plain PIN travels only here: the database keeps the hash.
    """

    membership_id: UUID
    user_id: UUID
    username: str
    pin: str


__all__ = [
    "BulkInvitationFailure",
    "BulkInvitationsRequest",
    "BulkInvitationsResponse",
    "MemberPinResponse",
    "MembershipResponse",
    "MembershipUpdate",
    "UserInvitationRequest",
    "UserInvitationResponse",
]
