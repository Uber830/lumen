"""Where the repository keeps what the static checks read.

The tests that parse the SQL migrations used to walk up from their own file,
which broke the moment they moved into a deeper folder. One module owns the
paths now.
"""

from __future__ import annotations

from pathlib import Path

# tests/support/paths.py -> support -> tests -> backend
BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_DIR.parent

# The migrations are applied in order: the inherited ones first, then the
# ones this project owns.
MIGRATION_DIRS = (
    REPO_ROOT / "db" / "migrations",
    BACKEND_DIR / "migrations",
)
# The stand-ins the inherited migrations expect (`auth` schema, the
# `authenticated` role).
SHIM = REPO_ROOT / "db" / "platform-shim.sql"

__all__ = ["BACKEND_DIR", "MIGRATION_DIRS", "REPO_ROOT", "SHIM"]
