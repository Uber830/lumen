"""Tests of the file store adapters.

The local store writes to a temporary folder. The Azure adapter is checked
with a double of the blob client: what matters there is that the key of a
file becomes the name of the blob under the prefix, and that the failures of
the service are translated into the errors the callers know.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from app.core.errors import ServiceUnavailableError, ValidationError
from app.storage.azure import AzureBlobObjectStore
from app.storage.local import LocalObjectStore


async def test_the_local_store_keeps_the_content(tmp_path: Path) -> None:
    """The round trip of a file keeps the content."""
    store = LocalObjectStore(tmp_path)

    await store.write("avatars/u1/avatar.png", b"contenido", content_type="image/png")

    assert await store.read("avatars/u1/avatar.png") == b"contenido"
    assert await store.exists("avatars/u1/avatar.png")
    assert (tmp_path / "avatars" / "u1" / "avatar.png").is_file()


async def test_the_local_store_replaces_a_file(tmp_path: Path) -> None:
    """A file with the same name is replaced, not duplicated."""
    store = LocalObjectStore(tmp_path)

    await store.write("class-content/guia.pdf", b"primero")
    await store.write("class-content/guia.pdf", b"segundo")

    assert await store.read("class-content/guia.pdf") == b"segundo"
    assert len(list((tmp_path / "class-content").iterdir())) == 1


async def test_the_local_store_removes_a_file(tmp_path: Path) -> None:
    """A file that is removed is gone; removing it again is not an error."""
    store = LocalObjectStore(tmp_path)

    await store.write("task-submissions/entrega.pdf", b"entrega")
    await store.delete("task-submissions/entrega.pdf")
    await store.delete("task-submissions/entrega.pdf")

    assert not await store.exists("task-submissions/entrega.pdf")
    with pytest.raises(FileNotFoundError):
        await store.read("task-submissions/entrega.pdf")


async def test_the_local_store_moves_a_file(tmp_path: Path) -> None:
    """A moved file keeps its content and leaves its folder behind."""
    store = LocalObjectStore(tmp_path)

    await store.write("pendientes/abc/libro.pdf", b"libro")
    await store.move("pendientes/abc/libro.pdf", "C-1041/libro.pdf")

    assert await store.read("C-1041/libro.pdf") == b"libro"
    assert not await store.exists("pendientes/abc/libro.pdf")
    # The empty folder does not keep a trace of what was in it.
    assert not (tmp_path / "pendientes" / "abc").exists()


async def test_a_key_cannot_walk_out_of_the_store(tmp_path: Path) -> None:
    """A key with a ".." would let a file be written outside of the store."""
    store = LocalObjectStore(tmp_path)

    with pytest.raises(ValidationError):
        await store.write("../escape.txt", b"fuera")


class _FakeBlob:
    """The blob client of the double."""

    def __init__(self, blobs: dict[str, bytes], name: str, container_url: str) -> None:
        self._blobs = blobs
        self._name = name
        self._container_url = container_url

    async def upload_blob(self, data: bytes, overwrite: bool = False, **_: Any) -> None:
        if not overwrite and self._name in self._blobs:
            raise RuntimeError("the blob is there")
        self._blobs[self._name] = data

    async def download_blob(self) -> Any:
        if self._name not in self._blobs:
            from azure.core.exceptions import ResourceNotFoundError

            raise ResourceNotFoundError("no such blob")
        return _FakeDownload(self._blobs[self._name])

    async def delete_blob(self, **_: Any) -> None:
        if self._name not in self._blobs:
            from azure.core.exceptions import ResourceNotFoundError

            raise ResourceNotFoundError("no such blob")
        del self._blobs[self._name]

    async def exists(self) -> bool:
        return self._name in self._blobs

    async def start_copy_from_url(self, url: str) -> dict[str, str]:
        name = url.split(f"{self._container_url}/", 1)[-1]
        self._blobs[self._name] = self._blobs[name]
        return {"copy_id": "1", "copy_status": "success"}

    async def get_blob_properties(self) -> Any:
        return {"copy": {"status": "success"}}


class _FakeDownload:
    """The answer of a download."""

    def __init__(self, content: bytes) -> None:
        self._content = content

    async def readall(self) -> bytes:
        return self._content


class _FakeContainer:
    """The container client of the double."""

    def __init__(self) -> None:
        self.blobs: dict[str, bytes] = {}
        self.url = "https://lumen.blob.core.windows.net/lumen"

    def get_blob_client(self, name: str) -> _FakeBlob:
        return _FakeBlob(self.blobs, name, self.url)

    async def upload_blob(self, name: str, data: bytes, **_: Any) -> None:
        self.blobs[name] = data


async def test_the_azure_store_writes_the_blob_under_the_prefix() -> None:
    """The key of a file is the name of the blob, under the prefix."""
    container = _FakeContainer()
    store = AzureBlobObjectStore(container, prefix="app")  # type: ignore[arg-type]

    await store.write("avatars/u1/avatar.png", b"contenido", content_type="image/png")

    assert list(container.blobs) == ["app/avatars/u1/avatar.png"]
    assert container.blobs["app/avatars/u1/avatar.png"] == b"contenido"
    assert await store.read("avatars/u1/avatar.png") == b"contenido"


async def test_the_azure_store_says_when_a_file_is_not_there() -> None:
    """A blob that is not there is a missing file, not a broken store."""
    store = AzureBlobObjectStore(_FakeContainer(), prefix="app")  # type: ignore[arg-type]

    with pytest.raises(FileNotFoundError):
        await store.read("avatars/u1/avatar.png")


async def test_the_azure_store_moves_the_blob() -> None:
    """The copy is made inside the account and the source is removed."""
    container = _FakeContainer()
    store = AzureBlobObjectStore(container, prefix="materiales")  # type: ignore[arg-type]

    await store.write("pendientes/abc/libro.pdf", b"libro")
    await store.move("pendientes/abc/libro.pdf", "C-1041/libro.pdf")

    assert list(container.blobs) == ["materiales/C-1041/libro.pdf"]
    assert await store.read("C-1041/libro.pdf") == b"libro"


async def test_the_azure_store_says_when_the_service_fails() -> None:
    """A failure of the service is an unavailable store, not a 500."""

    class _BrokenContainer(_FakeContainer):
        async def upload_blob(self, name: str, data: bytes, **_: Any) -> None:
            raise RuntimeError("the service is down")

    store = AzureBlobObjectStore(_BrokenContainer(), prefix="app")  # type: ignore[arg-type]

    with pytest.raises(ServiceUnavailableError):
        await store.write("avatars/u1/avatar.png", b"contenido")
