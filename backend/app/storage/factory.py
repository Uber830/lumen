"""The destination of the files.

STORAGE_PROVIDER says which one is used: "local" (the disk of the server, the
default for development) or "azure" (a container of Azure Blob Storage, the
one that survives a restart of the instance, because the disk of an App
Service is ephemeral).

The two stores of the application live in the same destination but not in the
same key space: the files of the people under "app/" and the material of the
catalog under "materiales/".
"""

from __future__ import annotations

from pathlib import Path

from app.config import Settings, get_settings
from app.storage.base import ObjectStore
from app.storage.local import LocalObjectStore

APP_PREFIX = "app"
MATERIAL_PREFIX = "materiales"


def file_root(settings: Settings | None = None) -> Path:
    """The directory where the files of the people live: a relative path is
    resolved against the backend folder, so the default (var/archivos) lands
    inside the project."""
    cfg = settings or get_settings()
    configured = Path(cfg.uploads_dir).expanduser()
    if configured.is_absolute():
        return configured.resolve()
    backend_root = Path(__file__).resolve().parents[2]
    return (backend_root / configured).resolve()


def material_root(settings: Settings | None = None) -> Path:
    """The folder where the files of the catalog live: a relative path is
    resolved against the backend folder, so the default (var/materiales) lands
    inside the project."""
    cfg = settings or get_settings()
    configured = Path(cfg.platform_storage_dir).expanduser()
    if configured.is_absolute():
        return configured.resolve()
    backend_root = Path(__file__).resolve().parents[2]
    return (backend_root / configured).resolve()


def build_file_store(settings: Settings | None = None) -> ObjectStore:
    """The store where the files of the people are written."""
    cfg = settings or get_settings()
    if cfg.storage_provider == "azure":
        from app.storage.azure import AzureBlobObjectStore, build_container

        return AzureBlobObjectStore(build_container(cfg), prefix=APP_PREFIX)
    return LocalObjectStore(file_root(cfg))


def build_material_store(settings: Settings | None = None) -> ObjectStore:
    """The store where the material of the catalog is written."""
    cfg = settings or get_settings()
    if cfg.storage_provider == "azure":
        from app.storage.azure import AzureBlobObjectStore, build_container

        return AzureBlobObjectStore(build_container(cfg), prefix=MATERIAL_PREFIX)
    return LocalObjectStore(material_root(cfg))


async def close_stores() -> None:
    """Close the clients of the destination. Called when the process shuts down."""
    from app.storage.azure import close_containers

    await close_containers()
