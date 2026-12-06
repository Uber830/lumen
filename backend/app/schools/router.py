"""Schools router: the profile of the caller's own school.

Schools are created by the platform team (`app.platform`); a school
only manages its own profile from here.
"""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.admin_permissions import SchoolPermission, require_permission
from app.core.context import RequestContext
from app.core.errors import ForbiddenError
from app.core.uploads import read_upload
from app.db.enums import SchoolRole
from app.db.session import get_db
from app.deps import get_context
from app.schools.operations import (
    get_school,
    update_school,
)
from app.schools.schemas import SchoolOut, SchoolUpdateRequest

router = APIRouter(prefix="/v1/schools", tags=["schools"])


def _require_school_admin(context: RequestContext) -> uuid.UUID:
    """Resolve the school the caller administers, or 403.

    The school comes from the caller's own membership, never the body.
    """
    membership = context.require_any_membership()
    if membership.role != SchoolRole.SCHOOL_ADMIN:
        raise ForbiddenError(
            "Only school administrators can change the school settings.",
            code="insufficient_role",
        )
    return membership.school_id


def _require_customization(context: RequestContext) -> uuid.UUID:
    """Resolve the school whose identity the caller may change.

    A secondary administrator reads the identity and does not change it.
    """
    membership = context.require_any_membership()
    if membership.role != SchoolRole.SCHOOL_ADMIN:
        raise ForbiddenError(
            "Only school administrators can change the school settings.",
            code="insufficient_role",
        )
    require_permission(membership.admin_role, SchoolPermission.CUSTOMIZATION_WRITE)
    return membership.school_id


def _school_out(school: object) -> SchoolOut:
    """Build the response shape from a School row."""
    return SchoolOut(
        id=school.id,  # type: ignore[attr-defined]
        name=school.name,  # type: ignore[attr-defined]
        short_code=school.short_code,  # type: ignore[attr-defined]
        status=school.status.value,  # type: ignore[attr-defined]
        display_name=school.display_name,  # type: ignore[attr-defined]
        logo_url=school.logo_url,  # type: ignore[attr-defined]
        primary_color=school.primary_color,  # type: ignore[attr-defined]
    )


@router.get("/me", response_model=SchoolOut)
async def get_my_school(
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SchoolOut:
    """Return the caller's primary school, including its branding.

    Any member can read it; editing is admin-only.
    """
    school_id = context.require_any_membership().school_id
    return _school_out(await get_school(session, school_id))


@router.patch("/me", response_model=SchoolOut)
async def update_my_school(
    body: SchoolUpdateRequest,
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SchoolOut:
    """Update the caller's school branding (principal only)."""
    school_id = _require_customization(context)
    school = await update_school(
        session,
        school_id=school_id,
        changes=body.model_dump(exclude_unset=True),
    )
    await session.commit()
    return _school_out(school)


@router.post("/me/logo", response_model=SchoolOut)
async def upload_my_school_logo(
    file: Annotated[UploadFile, File()],
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SchoolOut:
    """Upload the school logo and store its URL (principal only)."""
    school_id = _require_customization(context)
    content = await read_upload(
        file,
        max_bytes=storage.MAX_LOGO_BYTES,
        detail="The image exceeds the 5 MB limit.",
    )
    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The uploaded file is empty.",
        )
    logo_path = await storage.upload_school_logo(
        school_id=str(school_id),
        content=content,
        content_type=file.content_type or "application/octet-stream",
    )
    school = await update_school(session, school_id=school_id, changes={"logo_url": logo_path})
    await session.commit()
    return _school_out(school)


__all__ = ["router"]
