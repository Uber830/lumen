"""Delete the rows the e2e suite leaves behind in the development database."""

from __future__ import annotations

import asyncio
import sys

from sqlalchemy import text

from app.config import get_settings
from app.db.session import get_sessionmaker

STATEMENTS = (
    "delete from notifications where title ilike '%prueba e2e%' or body ilike '%prueba e2e%'",
    "delete from support_cases where title ilike '%prueba e2e%'",
    "delete from teacher_assignments where teacher_id in "
    "(select id from users where email like 'e2e.%@example.com')",
    "delete from school_memberships where user_id in "
    "(select id from users where email like 'e2e.%@example.com')",
    "delete from profiles where id in (select id from users where email like 'e2e.%@example.com')",
    "delete from users where email like 'e2e.%@example.com'",
    "delete from material_files where file_name ilike '%e2e%' and material_id is null",
)


async def main() -> int:
    url = get_settings().effective_database_url
    if url.rsplit("/", 1)[-1].startswith("lumen_test"):
        print("e2e cleanup: la base es de pruebas, no se toca")
        return 0

    async with get_sessionmaker()() as session:
        for statement in STATEMENTS:
            await session.execute(text(statement))
        await session.commit()
    print("e2e cleanup: residuos del e2e borrados")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
