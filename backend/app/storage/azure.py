"""The files in Azure Blob Storage.

The adapter speaks the Blob API through the official SDK, so the credentials
are the only thing that changes between deployments: the managed identity of
the App Service in Azure, a connection string in a development machine, or
whatever the environment offers.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Mapping

from azure.core.exceptions import ResourceNotFoundError
from azure.storage.blob import ContentSettings
from azure.storage.blob.aio import BlobClient, BlobServiceClient, ContainerClient

from app.config import Settings
from app.core.errors import ServiceUnavailableError
from app.storage.base import safe_key

# How long a copy inside the account may take before the move is given up.
COPY_TIMEOUT_SECONDS = 120.0


_containers: dict[tuple[str, str], ContainerClient] = {}


def build_container(settings: Settings) -> ContainerClient:
    """The container where the files live.

    With a connection string the credentials travel with the application.
    Without one the identity of the process is used: the managed identity of
    the App Service in Azure, and the credentials of the environment (or the
    Azure CLI) in a development machine.

    The client is kept: building one opens a connection and looks for the
    credentials, and the destination does not change while the process lives.
    """
    account = settings.azure_storage_account
    if not account:
        raise ServiceUnavailableError(
            "The storage account is not configured: set AZURE_STORAGE_ACCOUNT."
        )

    key = (account, settings.azure_storage_container)
    cached = _containers.get(key)
    if cached is not None:
        return cached

    connection_string = (
        settings.azure_storage_connection_string.get_secret_value()
        if settings.azure_storage_connection_string
        else ""
    )
    if connection_string:
        service = BlobServiceClient.from_connection_string(connection_string)
    else:
        from azure.identity.aio import DefaultAzureCredential

        service = BlobServiceClient(
            account_url=f"https://{account}.blob.core.windows.net",
            credential=DefaultAzureCredential(),
        )
    container = service.get_container_client(settings.azure_storage_container)
    _containers[key] = container
    return container


class AzureBlobObjectStore:
    """The files of the application, in a container of Azure Blob Storage.

    The key of a file is the name of the blob, under a prefix: the files of
    the people and the material of the catalog live in the same container
    without mixing.
    """

    def __init__(self, container: ContainerClient, *, prefix: str = "") -> None:
        self._container = container
        self._prefix = prefix.strip("/")

    def _name(self, key: str) -> str:
        clean = safe_key(key)
        return f"{self._prefix}/{clean}" if self._prefix else clean

    def _url(self, name: str) -> str:
        """The address of a blob, for the copy that stays inside the account."""
        return f"{self._container.url}/{name}"

    async def write(self, key: str, content: bytes, *, content_type: str | None = None) -> None:
        """Write the blob, replacing the one that is there."""
        try:
            await self._container.upload_blob(
                self._name(key),
                content,
                overwrite=True,
                content_settings=(
                    ContentSettings(content_type=content_type) if content_type else None
                ),
            )
        except Exception as exc:
            raise ServiceUnavailableError("The file store is not available.") from exc

    async def read(self, key: str) -> bytes:
        """The content of the blob."""
        blob = self._container.get_blob_client(self._name(key))
        try:
            downloader = await blob.download_blob()
            return await downloader.readall()
        except ResourceNotFoundError as exc:
            raise FileNotFoundError(key) from exc
        except Exception as exc:
            raise ServiceUnavailableError("The file store is not available.") from exc

    async def delete(self, key: str) -> None:
        """Remove the blob. A blob that is already gone is not an error."""
        blob = self._container.get_blob_client(self._name(key))
        try:
            await blob.delete_blob()
        except ResourceNotFoundError:
            return
        except Exception as exc:
            raise ServiceUnavailableError("The file store is not available.") from exc

    async def exists(self, key: str) -> bool:
        """Whether the blob is there."""
        blob = self._container.get_blob_client(self._name(key))
        try:
            return await blob.exists()
        except Exception as exc:
            raise ServiceUnavailableError("The file store is not available.") from exc

    async def move(self, key: str, new_key: str) -> None:
        """Move the blob.

        The copy is made by the account itself, so the bytes do not travel
        through the application: a catalog file can weigh hundreds of
        megabytes.
        """
        name = self._name(key)
        source = self._container.get_blob_client(name)
        target = self._container.get_blob_client(self._name(new_key))
        try:
            if not await source.exists():
                return
            copy = await target.start_copy_from_url(self._url(name))
            await self._wait_for_copy(target, copy)
            await source.delete_blob()
        except ResourceNotFoundError:
            return
        except ServiceUnavailableError:
            raise
        except Exception as exc:
            raise ServiceUnavailableError("The file store is not available.") from exc

    async def _wait_for_copy(self, target: BlobClient, copy: Mapping[str, object]) -> None:
        """Wait until the copy of a blob is done.

        The copy of a blob inside the same account is usually finished at once,
        but the service answers "pending" while it works: the copy is checked
        before the source is removed, so a file is never lost in between.
        """
        status = str(copy.get("copy_status", "")).lower()
        if status in ("", "success"):
            return

        deadline = time.monotonic() + COPY_TIMEOUT_SECONDS
        while time.monotonic() < deadline:
            properties = await target.get_blob_properties()
            state = getattr(properties, "copy", None)
            current = str(getattr(state, "status", "")).lower()
            if current == "success":
                return
            if current == "failed":
                raise ServiceUnavailableError("The file store could not move the file.")
            await asyncio.sleep(0.5)

        raise ServiceUnavailableError("The file store could not move the file.")
