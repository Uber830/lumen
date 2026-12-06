"""Where the files of the catalog live: the catalog keeps the key of the object,
never its address, and reads the file back through this adapter, which sits behind
a small interface so the destination can change without touching the catalog.
Today it is the folder named by `PLATFORM_STORAGE_DIR` (`backend/var/materiales` by
default). What lives here is the copy the platform serves, not the original of the
editorial house.
"""

from __future__ import annotations

import functools
import uuid
from pathlib import Path
from typing import Protocol

from anyio.to_thread import run_sync

from app.config import Settings, get_settings
from app.core.errors import ValidationError


class MaterialStorage(Protocol):
    """Where the files of the catalog are written."""

    async def save(self, *, key: str, content: bytes, content_type: str) -> None:
        """Write the content of a file."""

    async def delete(self, *, key: str) -> None:
        """Remove a file that is not needed anymore."""

    async def read(self, *, key: str) -> bytes:
        """Return the content of a file."""
        ...

    async def move(self, *, key: str, new_key: str) -> None:
        """Move a file to another key."""


def storage_root(settings: Settings | None = None) -> Path:
    """The folder where the files of the catalog are written: a relative path is
    resolved against the backend folder, so the default (`var/materiales`) lands
    inside the project."""
    settings = settings or get_settings()
    configured = Path(settings.platform_storage_dir).expanduser()
    if configured.is_absolute():
        return configured
    backend_root = Path(__file__).resolve().parents[2]
    return (backend_root / configured).resolve()


def safe_key(key: str) -> str:
    """The key of a file, checked before it touches the disk: the key comes from the
    catalog, but it is still an input, and a `..` would let a file be written
    outside of the folder or one of the files of the server be read."""
    cleaned = key.strip().replace("\\", "/")
    parts = [part for part in cleaned.split("/") if part not in ("", ".")]
    if not parts or any(part == ".." for part in parts):
        raise ValidationError(
            "The key of the file is not valid.",
            code="invalid_storage_key",
            extra={"key": key},
        )
    return "/".join(parts)


class LocalMaterialStorage:
    """The files of the catalog, on the disk of the server.

    The folder is created on the first write; every file keeps the name it was
    uploaded with, inside a folder named after its material.
    """

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()

    def _root(self) -> Path:
        return storage_root(self._settings)

    def _path(self, key: str) -> Path:
        root = self._root()
        target = (root / safe_key(key)).resolve()
        if not target.is_relative_to(root):
            raise ValidationError(
                "The key of the file is not valid.",
                code="invalid_storage_key",
                extra={"key": key},
            )
        return target

    # The disk work runs in a worker thread: a catalog file can weigh hundreds of
    # megabytes, and reading it inside the event loop would stall every other request
    # of the process, the event stream included.

    def _save(self, key: str, content: bytes) -> None:
        target = self._path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)

    def _delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)

    def _read(self, key: str) -> bytes:
        target = self._path(key)
        if not target.is_file():
            raise FileNotFoundError(key)
        return target.read_bytes()

    def _move(self, key: str, new_key: str) -> None:
        source = self._path(key)
        target = self._path(new_key)
        if not source.is_file():
            return
        target.parent.mkdir(parents=True, exist_ok=True)
        source.replace(target)
        # The folder the file leaves behind is removed when it is empty:
        # the pending folder does not keep a trace of what was in it.
        for folder in source.parents:
            if folder == target.parent or folder == self._root():
                break
            if not folder.is_dir() or any(folder.iterdir()):
                break
            folder.rmdir()

    async def save(self, *, key: str, content: bytes, content_type: str) -> None:
        """Write the file, creating the folders it needs."""
        await run_sync(functools.partial(self._save, key, content))

    async def delete(self, *, key: str) -> None:
        """Remove the file. A file that is already gone is not an error."""
        await run_sync(functools.partial(self._delete, key))

    async def read(self, *, key: str) -> bytes:
        """Return the content of the file."""
        return await run_sync(functools.partial(self._read, key))

    async def move(self, *, key: str, new_key: str) -> None:
        """Move the file to the folder of its material."""
        await run_sync(functools.partial(self._move, key, new_key))


def build_storage_key(*, file_name: str, material_code: str | None = None) -> str:
    """The key of an uploaded file inside the storage."""
    safe = "".join(
        character if character.isalnum() or character in "-_." else "-" for character in file_name
    ).strip("-")
    if not safe:
        safe = f"archivo-{uuid.uuid4().hex[:8]}"
    if material_code:
        return f"{material_code}/{safe}"
    return f"pendientes/{uuid.uuid4().hex}/{safe}"


_storage: MaterialStorage | None = None


def get_storage() -> MaterialStorage:
    """The storage the catalog writes to."""
    global _storage
    if _storage is None:
        _storage = LocalMaterialStorage()
    return _storage


def set_storage(storage: MaterialStorage | None) -> None:
    """Replace the storage. Used by the tests."""
    global _storage
    _storage = storage


__all__ = [
    "LocalMaterialStorage",
    "MaterialStorage",
    "build_storage_key",
    "get_storage",
    "safe_key",
    "set_storage",
    "storage_root",
]
