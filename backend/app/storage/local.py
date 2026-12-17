"""The files on the disk of the server.

The default destination: the development machine and the tests write here.
"""

from __future__ import annotations

import functools
from pathlib import Path

from anyio.to_thread import run_sync

from app.core.errors import ValidationError
from app.storage.base import safe_key


class LocalObjectStore:
    """The files of the application, on the disk of the server.

    The key is a path inside the store: the folder is created on the first
    write, and a file that is already there is replaced.
    """

    def __init__(self, root: Path) -> None:
        self._root = root.resolve()

    def _path(self, key: str) -> Path:
        target = (self._root / safe_key(key)).resolve()
        if not target.is_relative_to(self._root):
            raise ValidationError(
                "The key of the file is not valid.",
                code="invalid_storage_key",
                extra={"key": key},
            )
        return target

    # The disk work runs in a worker thread: a file can weigh hundreds of
    # megabytes, and reading it inside the event loop would stall every other
    # request of the process, the event stream included.

    def _write(self, key: str, content: bytes) -> None:
        target = self._path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)

    def _read(self, key: str) -> bytes:
        target = self._path(key)
        if not target.is_file():
            raise FileNotFoundError(key)
        return target.read_bytes()

    def _delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)

    def _exists(self, key: str) -> bool:
        return self._path(key).is_file()

    def _move(self, key: str, new_key: str) -> None:
        source = self._path(key)
        target = self._path(new_key)
        if not source.is_file():
            return
        target.parent.mkdir(parents=True, exist_ok=True)
        source.replace(target)
        # The folder the file leaves behind is removed when it is empty: the
        # pending folder does not keep a trace of what was in it.
        for folder in source.parents:
            if folder == target.parent or folder == self._root:
                break
            if not folder.is_dir() or any(folder.iterdir()):
                break
            folder.rmdir()

    async def write(self, key: str, content: bytes, *, content_type: str | None = None) -> None:
        """Write the file, creating the folders it needs."""
        await run_sync(functools.partial(self._write, key, content))

    async def read(self, key: str) -> bytes:
        """Return the content of the file."""
        return await run_sync(functools.partial(self._read, key))

    async def delete(self, key: str) -> None:
        """Remove the file. A file that is already gone is not an error."""
        await run_sync(functools.partial(self._delete, key))

    async def exists(self, key: str) -> bool:
        """Whether the file is there."""
        return await run_sync(functools.partial(self._exists, key))

    async def move(self, key: str, new_key: str) -> None:
        """Move the file."""
        await run_sync(functools.partial(self._move, key, new_key))
