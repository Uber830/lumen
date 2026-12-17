"""The interface of the file store, and the key rules every store shares."""

from __future__ import annotations

from typing import Protocol

from app.core.errors import ValidationError


class ObjectStore(Protocol):
    """Where the files of the application live.

    An implementation writes, reads, removes and moves objects addressed by a
    key. The key is what the database keeps, so it has to mean the same thing
    in every destination.
    """

    async def write(self, key: str, content: bytes, *, content_type: str | None = None) -> None:
        """Write the content of a file. A file that is already there is replaced."""

    async def read(self, key: str) -> bytes:
        """The content of a file. A file that is not there raises FileNotFoundError."""
        ...

    async def delete(self, key: str) -> None:
        """Remove a file. A file that is already gone is not an error."""

    async def exists(self, key: str) -> bool:
        """Whether the file is there."""
        ...

    async def move(self, key: str, new_key: str) -> None:
        """Move a file to another key."""


def safe_key(key: str) -> str:
    """The key of a file, checked before it touches the destination.

    The key comes from the application, but it is still an input: a ".."
    would let a file be written outside of the store, or one of the files of
    the server be read.
    """
    cleaned = key.strip().replace("\\", "/")
    parts = [part for part in cleaned.split("/") if part not in ("", ".")]
    if not parts or any(part == ".." for part in parts):
        raise ValidationError(
            "The key of the file is not valid.",
            code="invalid_storage_key",
            extra={"key": key},
        )
    return "/".join(parts)
