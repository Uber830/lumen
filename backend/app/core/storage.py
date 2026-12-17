"""The files of the application: avatars, the shields of the schools, the
material of a class and the deliveries.

The files live behind an adapter (the package `app/storage`): the disk of the
server or a container of Azure Blob Storage. This module keeps the names the
routers use, and the rules that do not depend on the destination: the name of
a file, the size limits and the path the API serves a file under.

The synchronous helpers are for the tests and the scripts, and only work with
the local destination. The requests use the asynchronous ones, which speak to
whichever destination is configured.
"""

from __future__ import annotations

import re
import unicodedata
import uuid
from pathlib import Path

from app.config import Settings, get_settings
from app.core.errors import ServiceUnavailableError, ValidationError
from app.storage.base import ObjectStore
from app.storage.factory import build_file_store, file_root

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

_override: ObjectStore | None = None


def get_file_store(settings: Settings | None = None) -> ObjectStore:
    """The store where the files of the people are written.

    It is built on every call: the local destination depends on the settings
    of the moment (the tests point it at a temporary folder), and the azure
    one keeps the client it already has. The tests can also replace it.
    """
    if _override is not None:
        return _override
    return build_file_store(settings)


def set_file_store(store: ObjectStore | None) -> None:
    """Replace the store. Used by the tests."""
    global _override
    _override = store


def storage_root(settings: Settings | None = None) -> Path:
    """The directory where the files live: a relative path is resolved against the
    backend folder, so the default (`var/archivos`) lands inside the project."""
    return file_root(settings)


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


def _local_only(settings: Settings | None = None) -> None:
    """The synchronous helpers only speak to the local destination."""
    cfg = settings or get_settings()
    if cfg.storage_provider != "local":
        raise ServiceUnavailableError(
            "The synchronous file helpers only work with the local store."
        )


def write_file(
    relative: str,
    content: bytes,
    *,
    content_type: str | None = None,
    settings: Settings | None = None,
) -> str:
    """Write a file in the local store and return its relative path, creating the
    path and replacing whatever was there under the same name."""
    _local_only(settings)
    root = storage_root(settings)
    target = _safe_path(root, relative)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return relative


def read_file(relative: str, *, settings: Settings | None = None) -> bytes:
    """Read a file of the local store."""
    _local_only(settings)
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
    """Write a file in the store and return its relative path."""
    store = get_file_store(settings)
    try:
        await store.write(relative, content, content_type=content_type)
    except (ServiceUnavailableError, ValidationError):
        raise
    except OSError as exc:
        raise ServiceUnavailableError("The file store is not available.") from exc
    return relative


async def read_file_async(relative: str, *, settings: Settings | None = None) -> bytes:
    """Read a file of the store."""
    store = get_file_store(settings)
    try:
        return await store.read(relative)
    except FileNotFoundError:
        raise
    except (ServiceUnavailableError, ValidationError):
        raise
    except OSError as exc:
        raise ServiceUnavailableError("The file store is not available.") from exc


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
    await write_file_async(relative, content, content_type=content_type, settings=settings)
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
    await write_file_async(relative, content, content_type=content_type, settings=settings)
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
    """Write a file of the local store that belongs to a school or a user."""
    _local_only(settings)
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
    """Write a file that belongs to a school or a user: a name that already exists is
    replaced, so the store does not grow with every version of the same document.
    """
    relative = f"{bucket}/{owner}/{filename}"
    await write_file_async(relative, content, content_type=content_type, settings=settings)
    return relative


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
    await write_file_async(relative, content, content_type=content_type, settings=settings)
    return relative
