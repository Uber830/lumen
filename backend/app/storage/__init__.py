"""The files of the application, behind an adapter.

The application writes two kinds of files: the ones of the people (avatars,
the shield of a school, the material of a class, the deliveries) and the ones
of the platform (the catalog of material). Both are a key and bytes, and both
can live in the disk of the server or in a blob store.

The interface is the same for every destination, so changing the provider is
a matter of writing another implementation of it: the routers, the catalog and
the keys already in the database keep working.
"""

from app.storage.base import ObjectStore, safe_key
from app.storage.factory import (
    build_file_store,
    build_material_store,
    file_root,
    material_root,
)
from app.storage.local import LocalObjectStore

__all__ = [
    "LocalObjectStore",
    "ObjectStore",
    "build_file_store",
    "build_material_store",
    "file_root",
    "material_root",
    "safe_key",
]
