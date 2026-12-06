"""Reading an upload without buffering more than the limit.

`UploadFile.read()` loads the whole part in memory, so checking the size *after*
the read still lets a client make the process hold whatever it sent. This reads in
chunks and stops as soon as the limit is exceeded.
"""

from __future__ import annotations

from fastapi import UploadFile

from app.core.errors import PayloadTooLargeError

# One megabyte per read: few awaits for a large file, negligible overshoot.
_CHUNK_BYTES = 1024 * 1024


async def read_upload(file: UploadFile, *, max_bytes: int, detail: str) -> bytes:
    """The content of an upload, refusing anything above `max_bytes`."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise PayloadTooLargeError(detail)
        chunks.append(chunk)
    return b"".join(chunks)


__all__ = ["read_upload"]
