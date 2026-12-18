"""The provisioning flow: the platform team creates a school.

This is the replacement of the self-service signup. A school asks the
platform team for access; the team creates the school and, when it
knows who will run it, the administrator with the data of access that
person needs to sign in for the first time.

The two things travel together:

- the username of the administrator, the text they type;
- the PIN, the secret they type, shown once and stored hashed.

The administrator is optional: a school can be registered before the
team knows who will run it. The school then stays closed, because the
membership is what opens the door, and the console says that it is
waiting for its administrator.

There is no email and no password: nothing has to be remembered
between the team and the school.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.operations import (
    create_user,
    find_user_by_username,
    generate_pin,
    is_valid_username,
    normalize_username,
    unique_username,
    username_from_name,
)
from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.db.enums import SchoolAdminRole, SchoolRole
from app.db.models.academics import Course
from app.db.models.identity import Plan, School, SchoolMembership
from app.platform.catalog import record_audit
from app.schools.operations import BootstrapError, bootstrap_school


@dataclass(frozen=True, slots=True)
class ProvisionedSchool:
    """The ids of the school that was created and, when there is one, its administrator."""

    school_id: uuid.UUID
    # The administrator is None when the school was registered without one.
    admin_user_id: uuid.UUID | None
    admin_username: str | None
    # The PIN of the administrator, in clear. It is shown once.
    admin_pin: str | None
    # The code of the school on sign-in.
    access_code: str


@dataclass(frozen=True, slots=True)
class ProvisionedAdmin:
    """The account of an administrator that was just created."""

    user_id: uuid.UUID
    username: str
    # The PIN, in clear. It is shown once.
    pin: str
    admin_role: str


async def default_plan_code(session: AsyncSession) -> str:
    """The plan a school gets when the team does not choose one.

    The plans are not managed yet: a new school starts with the
    cheapest active plan, and the one that comes first by code when
    two of them cost the same.
    """
    result = await session.execute(
        select(Plan.code)
        .where(Plan.is_active.is_(True))
        .order_by(Plan.price_cents, Plan.code)
        .limit(1)
    )
    code = result.scalar_one_or_none()
    if code is None:
        raise BootstrapError("P0002", "there is no active plan to assign")
    return code


async def admin_username_for(
    session: AsyncSession,
    *,
    admin_name: str,
    admin_username: str | None,
) -> str:
    """The username of an administrator: the one the team wrote, or one built from the name.

    A username is unique in the whole platform, so a name that is
    already taken is numbered instead of refused: two schools can have
    a coordinator with the same name, and the team should not have to
    invent a suffix for it.
    """
    if admin_username and admin_username.strip():
        normalized = normalize_username(admin_username)
        if not is_valid_username(normalized):
            raise ValidationError(
                "The username can only have lower-case letters, digits, dots, "
                "hyphens and underscores.",
                code="invalid_username",
            )
        if await find_user_by_username(session, normalized) is not None:
            raise ConflictError("A user with that username already exists.")
        return normalized

    return await unique_username(session, username_from_name(admin_name))


async def provision_school(
    session: AsyncSession,
    *,
    school_name: str,
    short_code: str,
    plan_code: str | None,
    trial_days: int,
    city: str | None = None,
    admin_name: str | None = None,
    admin_username: str | None = None,
    admin_pin: str | None = None,
) -> ProvisionedSchool:
    """Create a school, and its administrator when the team brings its data.

    The administrator's account is created with its PIN already set:
    the team hands the card over and the person signs in with it.

    Without a name there is no administrator: the school is created
    without a membership and stays closed until one is given to it.

    Raises ConflictError when the administrator's username is already
    registered, and BootstrapError when the school or the plan cannot
    be created.
    """
    admin = None
    pin: str | None = None
    if admin_name and admin_name.strip():
        pin = admin_pin or generate_pin()
        username = await admin_username_for(
            session,
            admin_name=admin_name,
            admin_username=admin_username,
        )
        admin = await create_user(
            session,
            username=username,
            full_name=admin_name.strip(),
            pin=pin,
        )
    elif admin_pin:
        raise ValidationError(
            "The PIN belongs to the administrator: write its name too.",
            code="invalid_admin",
        )

    # The plan is optional: when the team does not pick one, the
    # school gets the default one.
    if not plan_code or not plan_code.strip():
        plan_code = await default_plan_code(session)

    result = await bootstrap_school(
        session,
        user_id=admin.id if admin is not None else None,
        school_name=school_name,
        short_code=short_code,
        plan_code=plan_code,
        trial_days=trial_days,
        city=city,
    )

    return ProvisionedSchool(
        school_id=result.school_id,
        admin_user_id=admin.id if admin is not None else None,
        admin_username=admin.username if admin is not None else None,
        admin_pin=pin,
        access_code=result.access_code or "",
    )


async def provision_school_admin(
    session: AsyncSession,
    *,
    school_id: uuid.UUID,
    admin_name: str,
    admin_username: str | None = None,
    admin_pin: str | None = None,
) -> ProvisionedAdmin:
    """Give an administrator to a school, and the data of access to enter.

    The membership is what opens the door: a school that was registered
    without an administrator stays closed until this runs.

    The first administrator runs the school (the principal); the ones
    that come after help with the community and the academic structure.
    """
    school = await session.get(School, school_id)
    if school is None:
        raise NotFoundError("The school does not exist.")

    existing_result = await session.execute(
        select(SchoolMembership).where(
            SchoolMembership.school_id == school_id,
            SchoolMembership.role == SchoolRole.SCHOOL_ADMIN,
            SchoolMembership.revoked_at.is_(None),
            # A help session of the platform team is not part of the
            # team of the school: it does not take the rank.
            SchoolMembership.platform_session.is_(False),
        )
    )
    existing = list(existing_result.scalars().all())
    admin_role = SchoolAdminRole.PRINCIPAL if not existing else SchoolAdminRole.SECUNDARIO

    pin = admin_pin or generate_pin()
    username = await admin_username_for(
        session,
        admin_name=admin_name,
        admin_username=admin_username,
    )
    admin = await create_user(
        session,
        username=username,
        full_name=admin_name.strip(),
        pin=pin,
    )

    session.add(
        SchoolMembership(
            id=uuid.uuid4(),
            school_id=school_id,
            user_id=admin.id,
            role=SchoolRole.SCHOOL_ADMIN,
            admin_role=admin_role,
            is_primary=True,
            joined_at=datetime.now(UTC),
        )
    )
    await session.flush()

    return ProvisionedAdmin(
        user_id=admin.id,
        username=admin.username,
        pin=pin,
        admin_role=admin_role.value,
    )


@dataclass(frozen=True, slots=True)
class DeletedSchool:
    """The school that was erased, with the figures it had."""

    school_id: uuid.UUID
    name: str
    short_code: str
    students: int
    teachers: int
    admins: int
    courses: int


async def delete_school(
    session: AsyncSession,
    *,
    school_id: uuid.UUID,
    confirm: bool = False,
    reason: str | None = None,
    actor_id: uuid.UUID | None = None,
    actor_name: str | None = None,
) -> DeletedSchool:
    """Erase a school with everything it holds.

    The deletion is physical: the school goes away with its people,
    its courses and its grades. The people keep their account, but
    without a membership they have no door to come in.

    A school that carries data is erased only when the caller
    confirms: the server answers with the figures that are about to
    disappear, so the console can warn before it happens. The audit
    trail keeps the record with the name of the school and its figures.
    """
    school = await session.get(School, school_id)
    if school is None:
        raise NotFoundError("The school does not exist.")

    membership_rows = await session.execute(
        select(SchoolMembership.role, func.count())
        .where(
            SchoolMembership.school_id == school_id,
            SchoolMembership.revoked_at.is_(None),
            # A help session of the platform team is not part of the
            # school.
            SchoolMembership.platform_session.is_(False),
        )
        .group_by(SchoolMembership.role)
    )
    by_role = {role: count for role, count in membership_rows.all()}

    course_rows = await session.execute(
        select(func.count()).select_from(Course).where(Course.school_id == school_id)
    )
    course_count = int(course_rows.scalar() or 0)

    students = int(by_role.get(SchoolRole.STUDENT, 0))
    teachers = int(by_role.get(SchoolRole.TEACHER, 0))
    admins = int(by_role.get(SchoolRole.SCHOOL_ADMIN, 0))

    if not confirm and (students or teachers or admins or course_count):
        raise ConflictError(
            "This school carries data: erasing it takes its people and its courses away.",
            code="school_has_data",
            extra={
                "students": students,
                "teachers": teachers,
                "admins": admins,
                "courses": course_count,
            },
        )

    await record_audit(
        session,
        event_type="school.deleted",
        actor_id=actor_id,
        actor_name=actor_name,
        subject_type="school",
        subject_id=school_id,
        school_id=school_id,
        level="warning",
        detail={
            "name": school.name,
            "short_code": school.short_code,
            "reason": (reason or "").strip(),
            "students": students,
            "teachers": teachers,
            "admins": admins,
            "courses": course_count,
        },
    )

    # The record of the erasure goes before the school: the audit row
    # points at it, and the school is about to disappear.
    await session.flush()

    # The row goes away and the database takes the rest with it: the
    # memberships, the courses, the grades and the enrollments of the
    # school are erased by the cascades of the schema.
    await session.execute(delete(School).where(School.id == school_id))
    await session.commit()

    return DeletedSchool(
        school_id=school_id,
        name=school.name,
        short_code=school.short_code,
        students=students,
        teachers=teachers,
        admins=admins,
        courses=course_count,
    )


__all__ = [
    "DeletedSchool",
    "ProvisionedAdmin",
    "ProvisionedSchool",
    "admin_username_for",
    "default_plan_code",
    "delete_school",
    "provision_school",
    "provision_school_admin",
]
