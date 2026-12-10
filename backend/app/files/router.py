"""Files router: the uploads of the app and their download.

The files live on the disk of the server (see `app/core/storage.py`). Avatars and
school shields are public; the material of a class and the deliveries of a task
belong to the school, and a delivery only to its owner and the teachers.
"""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import optional_current_user
from app.core import storage
from app.core.context import Membership, RequestContext, load_context
from app.core.errors import NotFoundError
from app.core.uploads import read_upload
from app.db.enums import SchoolRole
from app.db.session import get_db
from app.deps import get_context

router = APIRouter(prefix="/v1/files", tags=["files"])


async def optional_context(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[object, Depends(optional_current_user)],
) -> RequestContext | None:
    """The context of the caller, when the request carries a session."""
    if user is None:
        return None
    return await load_context(
        session,
        user_id=uuid.UUID(user.user_id),  # type: ignore[attr-defined]
        username=user.username,  # type: ignore[attr-defined]
    )


MAX_UPLOAD_BYTES = 50 * 1024 * 1024

PUBLIC_BUCKETS = ("avatars", "school-logos")

# The buckets whose files are private to one person inside the school.
OWNER_BUCKETS = ("task-submissions",)

_ALLOWED_EXTENSIONS = {
    "pdf",
    "png",
    "jpg",
    "jpeg",
    "webp",
    "txt",
    "doc",
    "docx",
    "xls",
    "xlsx",
    "ppt",
    "pptx",
    "mp4",
    "mp3",
    "zip",
}

# An SVG is a document, not a picture: opened on its own it runs the script it
# carries, in the origin of the API. The sandbox stops that and it still paints in <img>.
_SVG_CSP = "default-src 'none'; style-src 'unsafe-inline'; sandbox"


def _extension_of(name: str) -> str:
    return name.rsplit(".", 1)[-1].lower() if "." in name else ""


def _check_extension(name: str) -> None:
    if _extension_of(name) not in _ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Ese tipo de archivo no se puede subir.",
        )


@router.post("/task-submissions/{task_id}")
async def upload_task_submission(
    task_id: uuid.UUID,
    context: Annotated[RequestContext, Depends(get_context)],
    file: Annotated[UploadFile, File()],
) -> dict[str, str]:
    """Upload the delivery of a task.

    Only a student of the school may deliver, and the file is written under their
    own id, so a delivery of one student is never the delivery of another.
    """
    membership = context.require_any_membership()
    if membership.role != SchoolRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo un estudiante puede entregar una tarea.",
        )

    _check_extension(file.filename or "")
    content = await read_upload(
        file,
        max_bytes=MAX_UPLOAD_BYTES,
        detail="El archivo supera el límite de 50 MB.",
    )

    filename = storage.safe_name(file.filename or "archivo")
    path = await storage.replace_file_async(
        bucket="task-submissions",
        owner=f"{membership.school_id}/{task_id}/{context.user_id}",
        filename=filename,
        content=content,
        content_type=file.content_type,
    )
    return {"path": path, "url": storage.public_path(path)}


@router.post("/class-content/{course_subject_id}")
async def upload_class_content(
    course_subject_id: uuid.UUID,
    context: Annotated[RequestContext, Depends(get_context)],
    file: Annotated[UploadFile, File()],
) -> dict[str, str]:
    """Upload the material of a class.

    Only a teacher of the school may upload, and the file is written under the
    school, so every member sees the same copy.
    """
    membership = context.require_any_membership()
    if membership.role not in (SchoolRole.TEACHER, SchoolRole.SCHOOL_ADMIN):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo un docente puede subir material.",
        )

    _check_extension(file.filename or "")
    content = await read_upload(
        file,
        max_bytes=MAX_UPLOAD_BYTES,
        detail="El archivo supera el límite de 50 MB.",
    )

    filename = storage.safe_name(file.filename or "archivo")
    path = await storage.replace_file_async(
        bucket="class-content",
        owner=f"{membership.school_id}/{course_subject_id}",
        filename=filename,
        content=content,
        content_type=file.content_type,
    )
    return {"path": path, "url": storage.public_path(path)}


def _plain_relative(relative: str) -> bool:
    """Whether a path is a plain list of names inside the store.

    The tenant check reads the school from the path as it was asked for, while the
    file is read from the path as it resolves: a `..` segment makes the two disagree
    and the read lands in the folder of another school. Nothing in the store is
    written with such a segment, so a path that carries one is refused outright.
    """
    if "\x00" in relative or "\\" in relative:
        return False
    segments = relative.split("/")
    return all(segment not in ("", ".", "..") for segment in segments)


def _school_of(relative: str) -> uuid.UUID | None:
    """The school a file belongs to, read from its path."""
    parts = relative.split("/")
    if len(parts) < 2:
        return None
    try:
        return uuid.UUID(parts[1])
    except ValueError:
        return None


def _may_read_submission(
    context: RequestContext,
    membership: Membership | None,
    relative: str,
) -> bool:
    """Whether the caller may read one delivery of a task.

    The path is `task-submissions/<school>/<task>/<student>/<file>`: its owner is
    the student, and the teachers of the school read it to grade it.
    """
    if context.is_platform_admin:
        return True
    parts = relative.split("/")
    if len(parts) < 5:
        return False
    try:
        owner = uuid.UUID(parts[3])
    except ValueError:
        return False
    if owner == context.user_id:
        return True
    return membership is not None and membership.role in (
        SchoolRole.TEACHER,
        SchoolRole.SCHOOL_ADMIN,
    )


@router.get("/{bucket}/{path:path}")
async def get_file(
    bucket: str,
    path: str,
    context: Annotated[RequestContext | None, Depends(optional_context)],
) -> Response:
    """Serve a file of the store.

    The avatars and the shields are public; the rest belongs to the school named in
    the path, and a delivery only to its owner and the teachers. A caller that does
    not belong to the school gets a 404, so the endpoint cannot be used to find out
    which school ids exist.
    """
    if bucket not in storage.BUCKETS:
        raise NotFoundError("El archivo no existe.")

    relative = f"{bucket}/{path}"
    if not _plain_relative(relative):
        raise NotFoundError("El archivo no existe.")

    if bucket not in PUBLIC_BUCKETS:
        if context is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Necesitás iniciar sesión para ver este archivo.",
            )
        school_id = _school_of(relative)
        # A path that names no school is refused instead of being
        # served: the check has to fail closed.
        if school_id is None:
            raise NotFoundError("El archivo no existe.")
        membership = context.membership_for(school_id)
        if membership is None and not context.is_platform_admin:
            raise NotFoundError("El archivo no existe.")
        if bucket in OWNER_BUCKETS and not _may_read_submission(context, membership, relative):
            raise NotFoundError("El archivo no existe.")

    try:
        content = await storage.read_file_async(relative)
    except FileNotFoundError as error:
        raise NotFoundError("El archivo no existe.") from error

    content_type = storage.content_type_for(relative)
    headers = {
        # A private file must not be stored by a shared cache on the way.
        "Cache-Control": (
            "public, max-age=300" if bucket in PUBLIC_BUCKETS else "private, max-age=300"
        ),
        "X-Content-Type-Options": "nosniff",
    }
    if content_type == "image/svg+xml":
        headers["Content-Security-Policy"] = _SVG_CSP

    return Response(content=content, media_type=content_type, headers=headers)
