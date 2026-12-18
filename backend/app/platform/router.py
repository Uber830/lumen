"""Platform router: the endpoints only the platform team can use.

The schools are onboarded here, not by the users. A visitor of the
public site asks for access, and the platform team creates the school
from this module.
"""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.operations import issue_user_pin
from app.core.context import RequestContext
from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.db.enums import SchoolAdminRole, SchoolRole
from app.db.models import SchoolMembership
from app.db.session import get_db
from app.deps import require_platform_admin
from app.platform.operations import provision_school, provision_school_admin
from app.platform.schemas import (
    AdminPinResponse,
    ProvisionSchoolAdminRequest,
    ProvisionSchoolAdminResponse,
    ProvisionSchoolRequest,
    ProvisionSchoolResponse,
)
from app.schools.operations import BootstrapError
from app.users.operations import get_user

router = APIRouter(prefix="/v1/platform", tags=["platform"])


@router.post(
    "/schools",
    response_model=ProvisionSchoolResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_school(
    body: ProvisionSchoolRequest,
    context: Annotated[RequestContext, Depends(require_platform_admin)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ProvisionSchoolResponse:
    """Create a school, and its administrator when the team brings its data.

    The response carries the data of access: the code of the school,
    the username of its administrator and the PIN. They are shown once,
    here, so the team can print the card the school receives.

    Without the name of an administrator the school is created without
    one: it stays closed, and the console offers to give it one.
    """
    try:
        provisioned = await provision_school(
            session,
            school_name=body.school_name,
            short_code=body.short_code,
            plan_code=body.plan_code,
            admin_username=body.admin_username,
            admin_name=body.admin_name,
            admin_pin=body.admin_pin,
            trial_days=body.trial_days,
            city=body.city,
        )
    except BootstrapError as exc:
        await session.rollback()
        # The business errors keep the SQLSTATE codes the frontend
        # already knows how to translate.
        if exc.code == "23505":
            raise ConflictError(exc.message, code="duplicate_school") from exc
        if exc.code == "P0002":
            raise NotFoundError(exc.message, code="plan_not_found") from exc
        raise ValidationError(exc.message, code="invalid_input") from exc

    await session.commit()

    return ProvisionSchoolResponse(
        school_id=provisioned.school_id,
        admin_user_id=provisioned.admin_user_id,
        admin_username=provisioned.admin_username,
        admin_pin=provisioned.admin_pin,
        access_code=provisioned.access_code,
    )


@router.post(
    "/schools/{school_id}/admin",
    response_model=ProvisionSchoolAdminResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_school_admin(
    school_id: uuid.UUID,
    body: ProvisionSchoolAdminRequest,
    context: Annotated[RequestContext, Depends(require_platform_admin)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ProvisionSchoolAdminResponse:
    """Give an administrator to a school, and the data of access to enter.

    The school can be registered without an administrator; this is what
    gives it one. The membership is what opens the door: until it
    exists, nobody can sign in to that school.

    The username is optional: when the team does not write one, it is
    built from the name, and it is numbered when the name is already
    taken by somebody else.
    """
    provisioned = await provision_school_admin(
        session,
        school_id=school_id,
        admin_name=body.admin_name,
        admin_username=body.admin_username,
        admin_pin=body.admin_pin,
    )
    await session.commit()

    return ProvisionSchoolAdminResponse(
        user_id=provisioned.user_id,
        username=provisioned.username,
        pin=provisioned.pin,
        admin_role=provisioned.admin_role,
    )


@router.post("/schools/{school_id}/admin-pin", response_model=AdminPinResponse)
async def issue_school_admin_pin(
    school_id: uuid.UUID,
    context: Annotated[RequestContext, Depends(require_platform_admin)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> AdminPinResponse:
    """Issue a new PIN for the administrator of a school.

    The old PIN stops working at once. The plain PIN travels only in
    this answer: the database keeps the hash.
    """
    result = await session.execute(
        select(SchoolMembership)
        .where(
            SchoolMembership.school_id == school_id,
            SchoolMembership.role == SchoolRole.SCHOOL_ADMIN,
            SchoolMembership.revoked_at.is_(None),
        )
        .order_by(SchoolMembership.joined_at.asc())
    )
    memberships = list(result.scalars().all())
    if not memberships:
        raise NotFoundError(
            "The school has no administrator.",
            code="no_school_admin",
        )

    principal = next(
        (m for m in memberships if m.admin_role == SchoolAdminRole.PRINCIPAL),
        memberships[0],
    )

    user = await get_user(session, principal.user_id)
    if user is None:
        raise NotFoundError(
            "The administrator of the school does not exist.",
            code="no_school_admin",
        )

    pin = await issue_user_pin(session, user_id=user.id)
    await session.commit()

    return AdminPinResponse(user_id=user.id, username=user.username, pin=pin)


__all__ = ["router"]
