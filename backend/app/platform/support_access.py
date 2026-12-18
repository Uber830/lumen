"""The support access of the platform team to a school.

When a case asks what is happening inside a school, the team needs to
look. The access it gets is read-only: it carries the role "support",
which none of the school endpoints accept, so the person can only read
the console of the support view.

It expires on its own after eight hours and every movement is written to
the audit trail: who asked, for which school, until when and why.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError, ValidationError
from app.db.enums import SchoolRole
from app.db.models import (
    Course,
    PlatformRole,
    Profile,
    School,
    SchoolMembership,
    StudentEnrollment,
    User,
)
from app.platform.catalog import record_audit

# How long the access lasts. It is short on purpose: the support work of
# a case does not take a day, and the access ends by itself.
SUPPORT_HOURS = 8

# The states an access can be in, as the console shows them.
ACCESS_ACTIVE = "activo"
ACCESS_EXPIRED = "expirado"
ACCESS_REVOKED = "revocado"


@dataclass(frozen=True, slots=True)
class SupportGrant:
    """One access of the platform team to a school."""

    membership_id: uuid.UUID
    school_id: uuid.UUID
    user_id: uuid.UUID
    username: str
    full_name: str | None
    support_until: datetime
    reason: str
    status: str = ACCESS_ACTIVE


@dataclass(frozen=True, slots=True)
class SupportMember:
    """One person of the school, as the console shows it."""

    user_id: uuid.UUID
    full_name: str | None
    username: str
    role: str
    status: str
    joined_at: datetime


@dataclass(frozen=True, slots=True)
class SupportCourse:
    """One course of the school, as the console shows it."""

    id: uuid.UUID
    name: str
    grade_label: str
    students: int


@dataclass(frozen=True, slots=True)
class SupportView:
    """The read-only view of a school."""

    school_id: uuid.UUID
    name: str
    short_code: str
    city: str | None
    status: str
    access_code: str
    students: int
    teachers: int
    courses: list[SupportCourse]
    members: list[SupportMember]


def access_status(membership: SchoolMembership, *, now: datetime) -> str:
    """The state of an access: alive, over or taken back."""
    if membership.revoked_at is not None:
        return ACCESS_REVOKED
    if membership.support_until is None or membership.support_until <= now:
        return ACCESS_EXPIRED
    return ACCESS_ACTIVE


async def grant_access(
    session: AsyncSession,
    *,
    school_id: uuid.UUID,
    user_id: uuid.UUID,
    actor_id: uuid.UUID,
    actor_name: str | None,
    reason: str,
    hours: int = SUPPORT_HOURS,
) -> SupportGrant:
    """Give a member of the platform team a read-only access to a school.

    The access is renewed when the person already had one, and it is
    written in the audit trail with the reason of the case.
    """
    reason = (reason or "").strip()
    if not reason:
        raise ValidationError("The reason of the access is required.")

    school = await session.get(School, school_id)
    if school is None:
        raise NotFoundError("The school does not exist.")

    user = await session.get(User, user_id)
    if user is None:
        raise NotFoundError("The user does not exist.")

    # The access belongs to the platform team: the people of the school
    # do not need one to be supported.
    platform = await session.execute(
        select(PlatformRole.user_id).where(PlatformRole.user_id == user_id)
    )
    if platform.scalar_one_or_none() is None:
        raise ValidationError("The support access is only for the platform team.")

    now = datetime.now(UTC)
    until = now + timedelta(hours=hours)

    existing = await session.execute(
        select(SchoolMembership).where(
            SchoolMembership.school_id == school_id,
            SchoolMembership.user_id == user_id,
            SchoolMembership.role == SchoolRole.SUPPORT,
        )
    )
    membership = existing.scalars().first()
    if membership is None:
        membership = SchoolMembership(
            id=uuid.uuid4(),
            school_id=school_id,
            user_id=user_id,
            role=SchoolRole.SUPPORT,
            is_primary=False,
            joined_at=now,
            support_until=until,
            support_reason=reason,
        )
        session.add(membership)
    else:
        # The previous access is renewed, not duplicated.
        membership.revoked_at = None
        membership.support_until = until
        membership.support_reason = reason

    profile = await session.get(Profile, user_id)
    full_name = profile.full_name if profile else None

    await record_audit(
        session,
        event_type="support.access_granted",
        actor_id=actor_id,
        actor_name=actor_name,
        subject_type="user",
        subject_id=user_id,
        school_id=school_id,
        level="warning",
        detail={
            "username": user.username,
            "reason": reason,
            "support_until": until.isoformat(),
            "hours": hours,
        },
    )
    await session.commit()

    return SupportGrant(
        membership_id=membership.id,
        school_id=school_id,
        user_id=user_id,
        username=user.username,
        full_name=full_name,
        support_until=until,
        reason=reason,
        status=ACCESS_ACTIVE,
    )


async def revoke_access(
    session: AsyncSession,
    *,
    membership_id: uuid.UUID,
    actor_id: uuid.UUID,
    actor_name: str | None,
) -> SupportGrant:
    """Take back a support access before it expires."""
    result = await session.execute(
        select(SchoolMembership).where(SchoolMembership.id == membership_id)
    )
    membership = result.scalars().first()
    if membership is None or membership.role != SchoolRole.SUPPORT:
        raise NotFoundError("The support access does not exist.")

    now = datetime.now(UTC)
    membership.revoked_at = now

    user = await session.get(User, membership.user_id)
    profile = await session.get(Profile, membership.user_id)

    await record_audit(
        session,
        event_type="support.access_revoked",
        actor_id=actor_id,
        actor_name=actor_name,
        subject_type="user",
        subject_id=membership.user_id,
        school_id=membership.school_id,
        level="warning",
        detail={"membership_id": str(membership_id)},
    )
    await session.commit()

    return SupportGrant(
        membership_id=membership.id,
        school_id=membership.school_id,
        user_id=membership.user_id,
        username=user.username if user else "",
        full_name=profile.full_name if profile else None,
        # The access had an expiry; a row without one is closed the same way.
        support_until=membership.support_until or now,
        reason=membership.support_reason or "",
        status=ACCESS_REVOKED,
    )


async def list_access(
    session: AsyncSession,
    *,
    school_id: uuid.UUID | None = None,
) -> list[SupportGrant]:
    """The support accesses that are alive, and the ones that ended."""
    statement = (
        select(
            SchoolMembership,
            User.username,
            Profile.full_name,
        )
        .join(User, User.id == SchoolMembership.user_id)
        .outerjoin(Profile, Profile.id == SchoolMembership.user_id)
        .where(SchoolMembership.role == SchoolRole.SUPPORT)
        .order_by(SchoolMembership.support_until.desc().nullslast())
    )
    if school_id is not None:
        statement = statement.where(SchoolMembership.school_id == school_id)

    result = await session.execute(statement)
    now = datetime.now(UTC)

    grants: list[SupportGrant] = []
    for membership, username, full_name in result.all():
        grants.append(
            SupportGrant(
                membership_id=membership.id,
                school_id=membership.school_id,
                user_id=membership.user_id,
                username=username,
                full_name=full_name,
                support_until=membership.support_until or now,
                reason=membership.support_reason or "",
                status=access_status(membership, now=now),
            )
        )
    return grants


async def school_view(session: AsyncSession, *, school_id: uuid.UUID) -> SupportView:
    """The read-only view of a school: its figures, its courses and its people."""
    school = await session.get(School, school_id)
    if school is None:
        raise NotFoundError("The school does not exist.")

    counts = await session.execute(
        select(SchoolMembership.role, func.count())
        .where(
            SchoolMembership.school_id == school_id,
            SchoolMembership.revoked_at.is_(None),
            SchoolMembership.role != SchoolRole.SUPPORT,
        )
        .group_by(SchoolMembership.role)
    )
    by_role = {role.value: count for role, count in counts.all()}

    students_in_courses = await session.execute(
        select(func.count())
        .select_from(StudentEnrollment)
        .where(
            StudentEnrollment.school_id == school_id,
            StudentEnrollment.status == "active",
        )
    )

    course_rows = await session.execute(
        select(Course, func.count(StudentEnrollment.id))
        .outerjoin(
            StudentEnrollment,
            (StudentEnrollment.course_id == Course.id) & (StudentEnrollment.status == "active"),
        )
        .where(Course.school_id == school_id)
        .group_by(Course.id)
        .order_by(Course.name)
    )
    courses = [
        SupportCourse(
            id=course.id,
            name=course.name,
            grade_label=course.grade_label,
            students=students,
        )
        for course, students in course_rows.all()
    ]

    member_rows = await session.execute(
        select(
            SchoolMembership.user_id,
            SchoolMembership.role,
            SchoolMembership.revoked_at,
            SchoolMembership.joined_at,
            User.username,
            Profile.full_name,
        )
        .join(User, User.id == SchoolMembership.user_id)
        .outerjoin(Profile, Profile.id == SchoolMembership.user_id)
        .where(
            SchoolMembership.school_id == school_id,
            SchoolMembership.role != SchoolRole.SUPPORT,
            # A help session of the platform team is not one of the
            # people of the school.
            SchoolMembership.platform_session.is_(False),
        )
        .order_by(SchoolMembership.role, Profile.full_name)
    )
    members = [
        SupportMember(
            user_id=user_id,
            full_name=full_name,
            username=username,
            role=role.value,
            status="inactivo" if revoked_at is not None else "activo",
            joined_at=joined_at,
        )
        for user_id, role, revoked_at, joined_at, username, full_name in member_rows.all()
    ]

    return SupportView(
        school_id=school.id,
        name=school.name,
        short_code=school.short_code,
        city=school.city,
        status=school.status.value,
        access_code=school.access_code or "",
        students=int(students_in_courses.scalar() or 0),
        teachers=by_role.get(SchoolRole.TEACHER.value, 0),
        courses=courses,
        members=members,
    )


__all__ = [
    "ACCESS_ACTIVE",
    "ACCESS_EXPIRED",
    "ACCESS_REVOKED",
    "SUPPORT_HOURS",
    "SupportCourse",
    "SupportGrant",
    "SupportMember",
    "SupportView",
    "access_status",
    "grant_access",
    "list_access",
    "revoke_access",
    "school_view",
]
