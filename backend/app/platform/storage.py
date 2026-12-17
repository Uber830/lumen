"""Where the files of the catalog live: the catalog keeps the key of the object,
never its address, and reads the file back through this adapter, which sits behind
a small interface so the destination can change without touching the catalog.

The destination comes from the settings: the disk of the server (the default) or a
container of Azure Blob Storage. What lives here is the copy the platform serves,
not the original of the editorial house.
"""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Protocol

from app.config import Settings
from app.storage.base import ObjectStore, safe_key
from app.storage.factory import build_material_store, material_root
from app.storage.local import LocalObjectStore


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


class _MaterialStore:
    """The material of the catalog, behind an object store.

    The catalog speaks in ``save`` and the store in ``write``: this is the
    adapter that joins the two, so a new destination only has to implement the
    store.
    """

    def __init__(self, store: ObjectStore) -> None:
        self._store = store

    async def save(self, *, key: str, content: bytes, content_type: str) -> None:
        """Write the file."""
        await self._store.write(key, content, content_type=content_type)

    async def delete(self, *, key: str) -> None:
        """Remove the file. A file that is already gone is not an error."""
        await self._store.delete(key)

    async def read(self, *, key: str) -> bytes:
        """Return the content of the file."""
        return await self._store.read(key)

    async def move(self, *, key: str, new_key: str) -> None:
        """Move the file to the folder of its material."""
        await self._store.move(key, new_key)


class LocalMaterialStorage(_MaterialStore):
    """The files of the catalog, on the disk of the server.

    The folder is created on the first write; every file keeps the name it was
    uploaded with, inside a folder named after its material.
    """

    def __init__(self, settings: Settings | None = None) -> None:
        super().__init__(LocalObjectStore(material_root(settings)))


def storage_root(settings: Settings | None = None) -> Path:
    """The folder where the files of the catalog are written: a relative path is
    resolved against the backend folder, so the default (`var/materiales`) lands
    inside the project."""
    return material_root(settings)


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


_override: MaterialStorage | None = None


def get_storage() -> MaterialStorage:
    """The storage the catalog writes to.

    It is built on every call: the local destination depends on the settings
    of the moment (the tests point it at a temporary folder), and the azure
    one keeps the client it already has. The tests can also replace it.
    """
    if _override is not None:
        return _override
    return _MaterialStore(build_material_store())


def set_storage(storage: MaterialStorage | None) -> None:
    """Replace the storage. Used by the tests."""
    global _override
    _override = storage


__all__ = [
    "LocalMaterialStorage",
    "MaterialStorage",
    "build_storage_key",
    "get_storage",
    "safe_key",
    "set_storage",
    "storage_root",
]
