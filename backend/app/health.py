"""Liveness and readiness probes.

`/health` never touches the database and answers 200 while the process is alive.
`/ready` pings the database and checks the schema: it answers 503 when Postgres
is unreachable or a migration is missing, and never 500 — a probe that raises
cannot tell an orchestrator what to do.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.db import session as db_session
from app.db.schema_check import SchemaStatus, schema_status

logger = logging.getLogger("lumen.health")

router = APIRouter(tags=["health"])


def _degraded(
    detail: str,
    *,
    database: bool,
    missing: tuple[str, ...] = (),
    missing_columns: tuple[str, ...] = (),
) -> JSONResponse:
    """A 503 with the same shape every failure uses.

    The names of the missing tables and columns map the schema, so they only travel
    outside production: the probe is unauthenticated and the detail belongs in the logs.
    """
    content: dict[str, object] = {
        "status": "degraded",
        "database": database,
        "detail": detail,
    }
    if not get_settings().is_production:
        if missing:
            content["missing_tables"] = list(missing)
        if missing_columns:
            content["missing_columns"] = list(missing_columns)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content=content,
        headers={"Cache-Control": "no-store"},
    )


async def _check_schema() -> SchemaStatus:
    """Open a session and ask whether the schema is the expected one."""
    async with db_session.get_sessionmaker()() as session:
        return await schema_status(session)


@router.get("/health", status_code=status.HTTP_200_OK)
def health() -> dict[str, str]:
    """Liveness probe. Always returns 200 if the process is up."""
    return {"status": "ok"}


@router.get("/ready", status_code=status.HTTP_200_OK)
async def ready() -> JSONResponse:
    """Readiness probe: 503 when the database or its schema is not usable."""
    database_ok = await db_session.check_database()

    if not database_ok:
        return _degraded(
            "The database is unreachable. Check DATABASE_URL and that the database is running.",
            database=False,
        )

    try:
        schema = await _check_schema()
    except Exception:
        # A misconfigured engine or a permission problem: the probe
        # reports it instead of raising, so the orchestrator sees a
        # not-ready instance rather than a broken one.
        logger.exception("Could not check the database schema")
        return _degraded(
            "The database answers, but the schema could not be checked. "
            "See the API logs for the cause.",
            database=True,
        )

    if not schema.ok:
        return _degraded(
            schema.message(),
            database=True,
            missing=schema.missing,
            missing_columns=schema.missing_columns,
        )

    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"status": "ok", "database": True, "schema": "ok"},
        headers={"Cache-Control": "no-store"},
    )
