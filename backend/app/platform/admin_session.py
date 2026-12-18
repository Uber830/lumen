"""The help session of the platform team inside a school.

A school that is starting up asks the platform team to do part of the
work: creating its students, its teachers or its administrators. While
the help lasts, the person of the platform team enters the school as
its administrator.

The session is a membership with the role `school_admin` and the mark
`platform_session`. It is not part of the team of the school: it does
not show up among its administrators, it expires on its own, it can be
closed before it ends and every movement goes to the audit trail with
the reason of the case.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.db.enums import SchoolAdminRole, SchoolRole
from app.db.models import PlatformRole, Profile, School, SchoolMembership, User
from app.platform.catalog import record_audit

# How long a help session lasts. It is short on purpose: the help of
# the startup does not take a day, and the session ends by itself.
PLATFORM_SESSION_HOURS = 2

# The longest a session may be asked to last.
MAX_PLATFORM_SESSION_HOURS = 8

# The states a session can be in, as the console shows them.
SESSION_ACTIVE = "activo"
SESSION_EXPIRED = "expirado"
SESSION_CLOSED = "cerrado"


@dataclass(frozen=True, slots=True)
class PlatformSession:
    """One help session of the platform team inside a school."""

    membership_id: uuid.UUID
    school_id: uuid.UUID
    user_id: uuid.UUID
    username: str
    full_name: str | None
    expires_at: datetime
    reason: str
    state: str = SESSION_ACTIVE


def session_state(membership: SchoolMembership, *, now: datetime) -> str:
    """The state of a session: alive, over or closed."""
    if membership.revoked_at is not None:
        return SESSION_CLOSED
    if membership.support_until is None or membership.support_until <= now:
        return SESSION_EXPIRED
    return SESSION_ACTIVE


async def start_session(
    session: AsyncSession,
    *,
    school_id: uuid.UUID,
    actor_id: uuid.UUID,
    actor_name: str | None,
    reason: str,
    hours: int = PLATFORM_SESSION_HOURS,
) -> PlatformSession:
    """Open a help session: the person of the platform team enters the school
    as its administrator.

    The session replaces the previous one of that person: nobody works
    on two schools at the same time. It is renewed when it already
    existed, and it is written in the audit trail with the reason of
    the case.
    """
    reason = (reason or "").strip()
    if not reason:
        raise ValidationError("The reason of the help is required.")

    hours = max(1, min(hours, MAX_PLATFORM_SESSION_HOURS))

    school = await session.get(School, school_id)
    if school is None:
        raise NotFoundError("The school does not exist.")

    platform = await session.execute(
        select(PlatformRole.user_id).where(PlatformRole.user_id == actor_id)
    )
    if platform.scalar_one_or_none() is None:
        raise ValidationError("The help session is only for the platform team.")

    user = await session.get(User, actor_id)
    if user is None:
        raise NotFoundError("The user does not exist.")

    now = datetime.now(UTC)
    until = now + timedelta(hours=hours)

    # One session at a time: the previous one is closed, so the person
    # never carries the scope of two schools at the same time.
    closed = await _close_other_sessions(
        session,
        user_id=actor_id,
        school_id=school_id,
        now=now,
    )

    result = await session.execute(
        select(SchoolMembership).where(
            SchoolMembership.school_id == school_id,
            SchoolMembership.user_id == actor_id,
            SchoolMembership.role == SchoolRole.SCHOOL_ADMIN,
        )
    )
    membership = result.scalars().first()

    if membership is not None and not membership.platform_session:
        # The person is an administrator of that school on her own
        # right: she does not need a session to work in it.
        raise ConflictError(
            "You are already an administrator of this school.",
            code="already_school_admin",
        )

    if membership is None:
        membership = SchoolMembership(
            id=uuid.uuid4(),
            school_id=school_id,
            user_id=actor_id,
            role=SchoolRole.SCHOOL_ADMIN,
            # The session carries the powers of the principal: the
            # school asked for the students, the teachers or the
            # administrators to be created.
            admin_role=SchoolAdminRole.PRINCIPAL,
            is_primary=False,
            joined_at=now,
            support_until=until,
            support_reason=reason,
            platform_session=True,
        )
        session.add(membership)
    else:
        # The previous session is renewed, not duplicated.
        membership.revoked_at = None
        membership.support_until = until
        membership.support_reason = reason
        membership.admin_role = SchoolAdminRole.PRINCIPAL

    profile = await session.get(Profile, actor_id)

    for previous in closed:
        await record_audit(
            session,
            event_type="platform.session_closed",
            actor_id=actor_id,
            actor_name=actor_name,
            subject_type="user",
            subject_id=actor_id,
            school_id=previous.school_id,
            level="warning",
            detail={"reason": previous.support_reason or ""},
        )

    await record_audit(
        session,
        event_type="platform.session_started",
        actor_id=actor_id,
        actor_name=actor_name,
        subject_type="user",
        subject_id=actor_id,
        school_id=school_id,
        level="warning",
        detail={
            "username": user.username,
            "school": school.name,
            "reason": reason,
            "support_until": until.isoformat(),
            "hours": hours,
        },
    )
    await session.commit()

    return PlatformSession(
        membership_id=membership.id,
        school_id=school_id,
        user_id=actor_id,
        username=user.username,
        full_name=profile.full_name if profile else None,
        expires_at=until,
        reason=reason,
        state=SESSION_ACTIVE,
    )


async def end_session(
    session: AsyncSession,
    *,
    membership_id: uuid.UUID,
    actor_id: uuid.UUID,
    actor_name: str | None,
) -> PlatformSession:
    """Close a help session before it ends."""
    result = await session.execute(
        select(SchoolMembership).where(
            SchoolMembership.id == membership_id,
            SchoolMembership.platform_session.is_(True),
        )
    )
    membership = result.scalars().first()
    if membership is None:
        raise NotFoundError("The help session does not exist.")

    now = datetime.now(UTC)
    membership.revoked_at = now

    user = await session.get(User, membership.user_id)
    profile = await session.get(Profile, membership.user_id)

    await record_audit(
        session,
        event_type="platform.session_closed",
        actor_id=actor_id,
        actor_name=actor_name,
        subject_type="user",
        subject_id=membership.user_id,
        school_id=membership.school_id,
        level="warning",
        detail={"membership_id": str(membership_id)},
    )
    await session.commit()

    return PlatformSession(
        membership_id=membership.id,
        school_id=membership.school_id,
        user_id=membership.user_id,
        username=user.username if user else "",
        full_name=profile.full_name if profile else None,
        expires_at=membership.support_until or now,
        reason=membership.support_reason or "",
        state=SESSION_CLOSED,
    )


async def list_sessions(
    session: AsyncSession,
    *,
    school_id: uuid.UUID | None = None,
) -> list[PlatformSession]:
    """The help sessions of the platform team, the alive ones and the ones that ended."""
    statement = (
        select(SchoolMembership, User.username, Profile.full_name)
        .join(User, User.id == SchoolMembership.user_id)
        .outerjoin(Profile, Profile.id == SchoolMembership.user_id)
        .where(SchoolMembership.platform_session.is_(True))
        .order_by(SchoolMembership.support_until.desc().nullslast())
    )
    if school_id is not None:
        statement = statement.where(SchoolMembership.school_id == school_id)

    result = await session.execute(statement)
    now = datetime.now(UTC)

    sessions: list[PlatformSession] = []
    for membership, username, full_name in result.all():
        sessions.append(
            PlatformSession(
                membership_id=membership.id,
                school_id=membership.school_id,
                user_id=membership.user_id,
                username=username,
                full_name=full_name,
                expires_at=membership.support_until or now,
                reason=membership.support_reason or "",
                state=session_state(membership, now=now),
            )
        )
    return sessions


async def _close_other_sessions(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    school_id: uuid.UUID,
    now: datetime,
) -> list[SchoolMembership]:
    """Close the sessions that the person carries in other schools."""
    result = await session.execute(
        select(SchoolMembership).where(
            SchoolMembership.user_id == user_id,
            SchoolMembership.platform_session.is_(True),
            SchoolMembership.revoked_at.is_(None),
            SchoolMembership.school_id != school_id,
        )
    )
    closed = list(result.scalars().all())
    for membership in closed:
        membership.revoked_at = now
    return closed


__all__ = [
    "MAX_PLATFORM_SESSION_HOURS",
    "PLATFORM_SESSION_HOURS",
    "SESSION_ACTIVE",
    "SESSION_CLOSED",
    "SESSION_EXPIRED",
    "PlatformSession",
    "end_session",
    "list_sessions",
    "session_state",
    "start_session",
]
