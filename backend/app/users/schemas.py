"""Pydantic request/response models for the users router."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator

# The role of a member: the same enum the models and the database use.
from app.db.enums import SchoolRole


class UserInvitationRequest(BaseModel):
    """Body for POST /v1/users/invitations.

    ``school_id`` is optional: it defaults to the requester's primary
    school, where the requester must be a school_admin.
    """

    email: EmailStr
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


class UserInvitationResponse(BaseModel):
    user_id: UUID
    email: EmailStr
    role: SchoolRole
    school_id: UUID
    membership_id: UUID
    # Single-use token to set a first password. There is no email
    # provider yet, so the admin shares the link. None when the user
    # already had a password.
    activation_token: str | None = None


class BulkInvitationsRequest(BaseModel):
    """Body for POST /v1/users/bulk-upload: one Auth user per row.

    Failures are reported per row; the rest of the batch still runs.
    """

    invitations: list[UserInvitationRequest] = Field(min_length=1, max_length=500)


class BulkInvitationFailure(BaseModel):
    index: str
    email: EmailStr | None = None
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


class ActivationLinkResponse(BaseModel):
    """The activation link of a member whose account is still pending."""

    membership_id: UUID
    user_id: UUID
    email: EmailStr
    # The one-time token the member redeems to set their password.
    activation_token: str
    # When the link stops working.
    expires_at: datetime
