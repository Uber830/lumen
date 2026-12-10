"""Pydantic models of the support desk of the platform role.

The closed vocabularies of the module (levels, states, channels) travel
with the options endpoint, so that the frontend never hardcodes them.
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.platform import support, support_access


class CaseOptions(BaseModel):
    """The closed catalogs of the support desk."""

    levels: list[str]
    statuses: list[str]
    channels: list[str]
    categories: list[str]


class CaseMessageOut(BaseModel):
    """One turn of the conversation."""

    id: UUID
    author_id: UUID | None = None
    author_name: str = ""
    # colegio or plataforma.
    author_role: str = "colegio"
    body: str
    # The files the author attached to the message: the support team
    # reads the same ones the school sent.
    attachment_ids: list[str] = Field(default_factory=list)
    created_at: datetime


class CaseSummary(BaseModel):
    """One case of the listing."""

    id: UUID
    code: str
    title: str
    category: str = "otro"
    school_id: UUID | None
    school_name: str | None
    opened_by: UUID | None = None
    opened_by_name: str = "Colegio"
    channel: str = "formulario_colegio"
    level: str = "info"
    status: str = "abierto"
    message_count: int
    last_message_at: datetime | None
    opened_at: datetime


class CasePage(BaseModel):
    """A page of cases."""

    items: list[CaseSummary]
    total: int
    page: int
    per_page: int


class AuditEventOut(BaseModel):
    """One movement of the platform, shown inside a case."""

    id: UUID
    event_type: str
    level: str
    actor_name: str | None
    detail: dict[str, object]
    created_at: datetime


class CaseDetail(CaseSummary):
    """The whole case: the conversation and the audit."""

    messages: list[CaseMessageOut]
    audit: list[AuditEventOut]
    can_resolve: bool


class ReplyRequest(BaseModel):
    """The answer of the platform team."""

    body: str = Field(min_length=1, max_length=4000)
    # The files the answer carries: the support team answers with a
    # document as well as with words.
    attachment_ids: list[str] = Field(default_factory=list)

    @field_validator("body")
    @classmethod
    def _not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class PlatformAttachmentOut(BaseModel):
    """The file the support team attached to its answer."""

    id: str
    name: str
    size: int
    url: str


class CreateCaseRequest(BaseModel):
    """The body of POST /v1/platform/cases.

    The platform team can open a conversation with a school: the case
    belongs to the school and the thread starts with the message of
    the team.
    """

    school_id: UUID
    title: str = Field(min_length=1, max_length=240)
    category: str = "otro"
    body: str = Field(min_length=1, max_length=4000)
    attachment_ids: list[str] = Field(default_factory=list)

    @field_validator("title", "body")
    @classmethod
    def _not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @field_validator("category")
    @classmethod
    def _known_category(cls, value: str) -> str:
        if value not in support.CASE_CATEGORIES:
            raise ValueError("must be one of the categories of the module")
        return value


class SupportAccessRequest(BaseModel):
    """The body of the grant of a support access.

    The access is read-only, it expires on its own and it goes to the
    audit trail with the reason of the case.
    """

    # Who of the platform team gets the access. Empty means the caller.
    user_id: UUID | None = None
    reason: str = Field(min_length=1, max_length=400)
    hours: int = Field(default=support_access.SUPPORT_HOURS, ge=1, le=24)

    @field_validator("reason")
    @classmethod
    def _not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class SupportAccessOut(BaseModel):
    """One access of the platform team to a school."""

    membership_id: UUID
    school_id: UUID
    user_id: UUID
    username: str
    full_name: str | None = None
    support_until: datetime
    reason: str = ""
    # activo, expirado or revocado.
    status: str = support_access.ACCESS_ACTIVE


class SupportAccessList(BaseModel):
    """The accesses of the platform team, the alive ones and the ones that ended."""

    items: list[SupportAccessOut]


class SupportMemberOut(BaseModel):
    """One person of the school, as the console shows it."""

    user_id: UUID
    full_name: str | None = None
    username: str
    role: str
    status: str
    joined_at: datetime


class SupportCourseOut(BaseModel):
    """One course of the school, as the console shows it."""

    id: UUID
    name: str
    grade_label: str
    students: int


class SupportSchoolView(BaseModel):
    """The read-only view of a school."""

    school_id: UUID
    name: str
    short_code: str
    city: str | None = None
    status: str
    # The six digits the members of the school type to sign in.
    access_code: str
    students: int
    teachers: int
    courses: list[SupportCourseOut] = Field(default_factory=list)
    members: list[SupportMemberOut] = Field(default_factory=list)


def support_access_out(grant: support_access.SupportGrant) -> SupportAccessOut:
    """One access, as the console shows it."""
    return SupportAccessOut(
        membership_id=grant.membership_id,
        school_id=grant.school_id,
        user_id=grant.user_id,
        username=grant.username,
        full_name=grant.full_name,
        support_until=grant.support_until,
        reason=grant.reason,
        status=grant.status,
    )


def support_school_view(view: support_access.SupportView) -> SupportSchoolView:
    """The read-only view of a school, as the console shows it."""
    return SupportSchoolView(
        school_id=view.school_id,
        name=view.name,
        short_code=view.short_code,
        city=view.city,
        status=view.status,
        access_code=view.access_code,
        students=view.students,
        teachers=view.teachers,
        courses=[
            SupportCourseOut(
                id=course.id,
                name=course.name,
                grade_label=course.grade_label,
                students=course.students,
            )
            for course in view.courses
        ],
        members=[
            SupportMemberOut(
                user_id=member.user_id,
                full_name=member.full_name,
                username=member.username,
                role=member.role,
                status=member.status,
                joined_at=member.joined_at,
            )
            for member in view.members
        ],
    )


def case_options() -> CaseOptions:
    """The closed catalogs of the module."""
    return CaseOptions(
        levels=list(support.CASE_LEVELS),
        statuses=list(support.CASE_STATUSES),
        channels=list(support.CASE_CHANNELS),
        categories=list(support.CASE_CATEGORIES),
    )


__all__ = [
    "AuditEventOut",
    "CaseDetail",
    "CaseMessageOut",
    "CaseOptions",
    "CasePage",
    "CaseSummary",
    "CreateCaseRequest",
    "PlatformAttachmentOut",
    "ReplyRequest",
    "SupportAccessList",
    "SupportAccessOut",
    "SupportAccessRequest",
    "SupportCourseOut",
    "SupportMemberOut",
    "SupportSchoolView",
    "case_options",
    "support_access_out",
    "support_school_view",
]
