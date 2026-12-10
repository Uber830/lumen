"""The provisioning flow: the platform team creates a school.

This is the replacement of the self-service signup. A school asks the
platform team for access; the team creates the school, its
administrator and the data of access the administrator needs to sign
in for the first time.

The data of access are three things and they travel together:

- the username of the administrator, the text they type;
- the PIN, the secret they type, shown once and stored hashed;
- the access code of the school, the six digits that say where they
  enter.

There is no email and no password: nothing has to be remembered
between the team and the school.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.operations import create_user, generate_pin
from app.db.models.identity import Plan
from app.schools.operations import BootstrapError, bootstrap_school


@dataclass(frozen=True, slots=True)
class ProvisionedSchool:
    """The ids of the school that was created and its administrator."""

    school_id: uuid.UUID
    admin_user_id: uuid.UUID
    admin_username: str
    # The PIN of the administrator, in clear. It is shown once.
    admin_pin: str
    # The code of the school on sign-in.
    access_code: str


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


async def provision_school(
    session: AsyncSession,
    *,
    school_name: str,
    short_code: str,
    plan_code: str | None,
    admin_username: str,
    admin_name: str,
    trial_days: int,
    city: str | None = None,
    admin_pin: str | None = None,
) -> ProvisionedSchool:
    """Create a school, its administrator and the data of access.

    The administrator's account is created with its PIN already set:
    the team hands the card over and the person signs in with it.

    Raises ConflictError when the administrator's username is already
    registered, and BootstrapError when the school or the plan cannot
    be created.
    """
    pin = admin_pin or generate_pin()

    admin = await create_user(
        session,
        username=admin_username,
        full_name=admin_name,
        pin=pin,
    )

    # The plan is optional: when the team does not pick one, the
    # school gets the default one.
    if not plan_code or not plan_code.strip():
        plan_code = await default_plan_code(session)

    result = await bootstrap_school(
        session,
        user_id=admin.id,
        school_name=school_name,
        short_code=short_code,
        plan_code=plan_code,
        trial_days=trial_days,
        city=city,
    )

    return ProvisionedSchool(
        school_id=result.school_id,
        admin_user_id=admin.id,
        admin_username=admin.username,
        admin_pin=pin,
        access_code=result.access_code or "",
    )


__all__ = [
    "ProvisionedSchool",
    "provision_school",
]
