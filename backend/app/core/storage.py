"""The file store of the application: the files live on the disk of the server.

A path is relative to the root of the store (``avatars/<user>/avatar.png``) and
its first segment is the bucket the app used to have, so the rows already in the
database keep their meaning. The synchronous helpers are for the tests and the
scripts; the asynchronous ones are what the request handlers call, so a large read
or write does not block the event loop.
"""

from __future__ import annotations

import functools
import re
import unicodedata
import uuid
from pathlib import Path

from anyio.to_thread import run_sync

from app.config import Settings, get_settings
from app.core.errors import ServiceUnavailableError, ValidationError

BUCKETS = (
    "avatars",
    "school-logos",
    "class-content",
    "task-submissions",
    "support-attachments",
)

MAX_AVATAR_BYTES = 5 * 1024 * 1024
# The shield of a school: the one limit the routers, the validator and the
# frontend agree on (the panel refuses anything above 2 MB).
MAX_LOGO_BYTES = 2 * 1024 * 1024
# The file a school attaches to a support request.
MAX_SUPPORT_ATTACHMENT_BYTES = 10 * 1024 * 1024

_AVATAR_MIME_EXT = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
}

_LOGO_MIME_EXT = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/svg+xml": "svg",
}

_EXT_CONTENT_TYPE = {
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "webp": "image/webp",
    "svg": "image/svg+xml",
    "pdf": "application/pdf",
    "txt": "text/plain; charset=utf-8",
    "doc": "application/msword",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "xls": "application/vnd.ms-excel",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "ppt": "application/vnd.ms-powerpoint",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "mp4": "video/mp4",
    "mp3": "audio/mpeg",
    "zip": "application/zip",
}


def storage_root(settings: Settings | None = None) -> Path:
    """The directory where the files live: a relative path is resolved against the
    backend folder, so the default (`var/archivos`) lands inside the project."""
    cfg = settings or get_settings()
    configured = Path(cfg.uploads_dir).expanduser()
    if configured.is_absolute():
        return configured.resolve()
    backend_root = Path(__file__).resolve().parents[2]
    return (backend_root / configured).resolve()


def safe_name(name: str) -> str:
    """The name of a file, cleaned before it touches the disk.

    The browser sends the name the person gave the file, with spaces, accents or
    characters the file system does not like. The extension is kept: the reader of
    the row uses it to know the type of the file.
    """
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "-", unicodedata.normalize("NFD", name))
    cleaned = re.sub(r"-+", "-", cleaned).strip("-. ")[:120]
    return cleaned or "archivo"


def _safe_path(root: Path, relative: str) -> Path:
    """The absolute path of a relative one, without leaving the store."""
    candidate = (root / relative).resolve()
    if not candidate.is_relative_to(root):
        raise ValidationError("Invalid file path.", code="invalid_path")
    return candidate


def write_file(
    relative: str,
    content: bytes,
    *,
    content_type: str | None = None,
    settings: Settings | None = None,
) -> str:
    """Write a file in the store and return its relative path, creating the path and
    replacing whatever was there under the same name."""
    root = storage_root(settings)
    target = _safe_path(root, relative)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return relative


def read_file(relative: str, *, settings: Settings | None = None) -> bytes:
    """Read a file of the store."""
    root = storage_root(settings)
    target = _safe_path(root, relative)
    if not target.is_file():
        raise FileNotFoundError(relative)
    return target.read_bytes()


async def write_file_async(
    relative: str,
    content: bytes,
    *,
    content_type: str | None = None,
    settings: Settings | None = None,
) -> str:
    """`write_file` off the event loop."""
    return await run_sync(
        functools.partial(
            write_file, relative, content, content_type=content_type, settings=settings
        )
    )


async def read_file_async(relative: str, *, settings: Settings | None = None) -> bytes:
    """`read_file` off the event loop."""
    return await run_sync(functools.partial(read_file, relative, settings=settings))


def content_type_for(relative: str) -> str:
    """The content type of a file, by its extension."""
    extension = relative.rsplit(".", 1)[-1].lower() if "." in relative else ""
    return _EXT_CONTENT_TYPE.get(extension, "application/octet-stream")


def public_path(relative: str) -> str:
    """The path the API serves a file under."""
    return f"/v1/files/{relative.lstrip('/')}"


async def upload_avatar(
    *,
    user_id: str,
    content: bytes,
    content_type: str,
    settings: Settings | None = None,
) -> str:
    """Store an avatar image and return the path of the file.

    Validates the MIME type and the size, then writes to
    ``avatars/{user_id}/avatar.{ext}`` with a random suffix, so a replaced photo is
    never the cached one.
    """
    ext = _AVATAR_MIME_EXT.get(content_type)
    if ext is None:
        raise ValidationError(
            "Unsupported image type. Use PNG, JPG or WEBP.",
            code="invalid_image_type",
        )
    if len(content) > MAX_AVATAR_BYTES:
        raise ValidationError("The image exceeds the 5 MB limit.", code="image_too_large")

    relative = f"avatars/{user_id}/avatar-{uuid.uuid4().hex}.{ext}"
    try:
        await write_file_async(relative, content, content_type=content_type, settings=settings)
    except OSError as exc:
        raise ServiceUnavailableError("The file store is not available.") from exc
    return relative


async def upload_school_logo(
    *,
    school_id: str,
    content: bytes,
    content_type: str,
    settings: Settings | None = None,
) -> str:
    """Store the logo of a school in ``school-logos/{school_id}/logo-{uuid}.{ext}``.

    Accepts PNG, JPEG and SVG up to 2 MB.
    """
    ext = _LOGO_MIME_EXT.get(content_type)
    if ext is None:
        raise ValidationError(
            "Unsupported image type. Use PNG, JPG or SVG.",
            code="invalid_image_type",
        )
    if len(content) > MAX_LOGO_BYTES:
        raise ValidationError("The image exceeds the 2 MB limit.", code="image_too_large")

    relative = f"school-logos/{school_id}/logo-{uuid.uuid4().hex}.{ext}"
    try:
        await write_file_async(relative, content, content_type=content_type, settings=settings)
    except OSError as exc:
        raise ServiceUnavailableError("The file store is not available.") from exc
    return relative


def replace_file(
    *,
    bucket: str,
    owner: str,
    filename: str,
    content: bytes,
    content_type: str | None = None,
    settings: Settings | None = None,
) -> str:
    """Write a file that belongs to a school or a user: a name that already exists is
    replaced, so the store does not grow with every version of the same document.
    """
    root = storage_root(settings)
    relative = f"{bucket}/{owner}/{filename}"
    target = _safe_path(root, relative)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return relative


async def replace_file_async(
    *,
    bucket: str,
    owner: str,
    filename: str,
    content: bytes,
    content_type: str | None = None,
    settings: Settings | None = None,
) -> str:
    """`replace_file` off the event loop."""
    return await run_sync(
        functools.partial(
            replace_file,
            bucket=bucket,
            owner=owner,
            filename=filename,
            content=content,
            content_type=content_type,
            settings=settings,
        )
    )


async def upload_support_attachment(
    *,
    school_id: str,
    filename: str,
    content: bytes,
    content_type: str | None = None,
    settings: Settings | None = None,
) -> str:
    """Store a file a school attaches to a support request.

    It goes to ``support-attachments/{school_id}/{name}``: only the members of the
    school (and the support team) read it.
    """
    if len(content) > MAX_SUPPORT_ATTACHMENT_BYTES:
        raise ValidationError(
            "The file exceeds the 10 MB limit.",
            code="file_too_large",
        )

    name = safe_name(filename)
    relative = f"support-attachments/{school_id}/{uuid.uuid4().hex}-{name}"
    try:
        await write_file_async(relative, content, content_type=content_type, settings=settings)
    except OSError as exc:
        raise ServiceUnavailableError("The file store is not available.") from exc
    return relative
