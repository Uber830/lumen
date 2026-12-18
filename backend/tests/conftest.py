"""pytest fixtures for the Lumen backend.

The tests run against a real Postgres: the database comes from
TEST_DATABASE_URL (or DATABASE_URL), and the tests that need it are
skipped when neither is set.

    createdb lumen_test
    TEST_DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/lumen_test \\
        uv run pytest

Isolation: the schema is created once and kept, so the suite does not
depend on file order. `db_session` rolls back at the end of the test,
but the HTTP client commits for real: endpoint tests clean up with
`cleanup_users` and use unique values so they do not collide.
"""

from __future__ import annotations

import os
import time
import uuid
from collections.abc import AsyncIterator, Iterator
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

os.environ.setdefault("CORS_ALLOWED_ORIGINS", "http://localhost:8080")
os.environ.setdefault("JWT_SECRET", "test-jwt-secret-with-enough-entropy-for-hs256")
# The Argon2 parameters of the production defaults are tuned for a real
# login. The suite hashes hundreds of PINs, so it runs with the cheapest
# ones the configuration allows: the tests are about the flow, not about
# the cost of the hash.
os.environ.setdefault("ARGON2_TIME_COST", "1")
os.environ.setdefault("ARGON2_MEMORY_COST", "8192")
os.environ.setdefault("ARGON2_PARALLELISM", "1")

# The app builds its own engine from DATABASE_URL at startup: point it at
# the same database, so the schema check exercises the real path.
if "DATABASE_URL" not in os.environ and os.environ.get("TEST_DATABASE_URL"):
    os.environ["DATABASE_URL"] = os.environ["TEST_DATABASE_URL"]

TEST_JWT_SECRET = os.environ["JWT_SECRET"]
TEST_USER_ID = "11111111-1111-1111-1111-111111111111"
TEST_USER_USERNAME = "admin.test"

# The usernames the suite creates. The cleanup wipes them: the
# endpoints commit their writes, so without it the rows would leak
# from one test to the next.
TEST_USERNAME_PREFIX = ".test"


def mint_token(
    user_id: str = TEST_USER_ID,
    username: str = TEST_USER_USERNAME,
    *,
    secret: str | None = None,
    expires_in: int = 600,
    issuer: str = "lumen-api",
    audience: str = "lumen-frontend",
) -> str:
    """Create an access token signed the way the backend signs them.

    The keyword arguments mint a token that is wrong in one specific
    way, which is what the rejection tests need.
    """
    now = int(time.time())
    return jwt.encode(
        {
            "sub": user_id,
            "username": username,
            "aud": audience,
            "iss": issuer,
            "iat": now,
            "exp": now + expires_in,
            "jti": uuid.uuid4().hex,
        },
        secret or TEST_JWT_SECRET,
        algorithm="HS256",
    )


@pytest.fixture
def settings():
    """A real Settings instance from the env vars set above."""
    from app.config import get_settings

    get_settings.cache_clear()
    return get_settings()


@pytest.fixture(scope="session")
def database_url() -> str:
    """The Postgres URL the test suite runs against (TEST_DATABASE_URL)."""
    url = os.environ.get("TEST_DATABASE_URL") or os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip(
            "No database configured. Set TEST_DATABASE_URL (or DATABASE_URL) to "
            "run the database-backed tests."
        )
    # The fixtures delete rows (`cleanup_users` wipes the sign-in trail and
    # every test account): the database name has to say it is a test
    # one.
    database_name = url.rsplit("/", 1)[-1].split("?", 1)[0]
    if "test" not in database_name.lower():
        pytest.exit(
            f"Refusing to run against the database {database_name!r}: the suite "
            "deletes rows. Point TEST_DATABASE_URL at a database whose name "
            "contains 'test'.",
            returncode=1,
        )
    # The engine is created with the asyncpg driver; a bare
    # postgresql:// URL would select the sync driver.
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url


@pytest.fixture(scope="session")
def engine(database_url: str):
    """A session-scoped async engine bound to the test database.

    Without a pool: the sync TestClient and the async fixtures run on
    different event loops, and sharing pooled connections makes asyncpg
    raise "another operation is in progress". The schema is created
    once and kept, so the suite does not depend on file order.
    """
    import asyncio

    from app.db.models import Base

    test_engine = create_async_engine(
        database_url,
        echo=False,
        poolclass=NullPool,
    )

    async def _create_schema() -> None:
        async with test_engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    # create_all must run inside an event loop; the fixture is
    # synchronous, so drive it with its own loop.
    loop = asyncio.new_event_loop()
    try:
        loop.run_until_complete(_create_schema())
    finally:
        loop.close()

    yield test_engine


@pytest.fixture(scope="session")
def session_factory(engine) -> async_sessionmaker[AsyncSession]:
    """A session factory bound to the test engine."""
    return async_sessionmaker(bind=engine, expire_on_commit=False, autoflush=False)


@pytest.fixture
async def db_session(session_factory) -> AsyncIterator[AsyncSession]:
    """A database session for direct assertions, rolled back at the end of the test."""
    async with session_factory() as session:
        transaction = await session.begin()
        try:
            yield session
        finally:
            await transaction.rollback()


@pytest.fixture
async def seeded_school(engine) -> AsyncIterator[UUID]:
    """A school plus a school_admin membership for the test user.

    The rows are committed: the HTTP client reads through its own
    connection, so a fixture-scoped transaction would be invisible.
    """
    from app.db.enums import SchoolAdminRole, SchoolRole
    from app.db.models import School, SchoolMembership, User

    school_id = uuid.uuid4()
    user_id = UUID(TEST_USER_ID)

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        session.add(
            School(
                id=school_id,
                name=f"Colegio {school_id.hex[:8]}",
                short_code=f"T{school_id.hex[:6].upper()}",
                access_code=f"{int(uuid.uuid4()) % 900000 + 100000:06d}",
                status="active",
            )
        )
        # The test user is shared across tests: `on_conflict_do_nothing`
        # keeps the fixture idempotent.
        await session.execute(
            pg_insert(User)
            .values(
                id=user_id,
                username=TEST_USER_USERNAME,
                pin_hash="",
                full_name="Admin",
            )
            .on_conflict_do_nothing(index_elements=[User.id])
        )
        session.add(
            SchoolMembership(
                id=uuid.uuid4(),
                school_id=school_id,
                user_id=user_id,
                role=SchoolRole.SCHOOL_ADMIN,
                admin_role=SchoolAdminRole.PRINCIPAL,
                is_primary=True,
                joined_at=datetime.now(UTC),
            )
        )
        await session.commit()

    yield school_id

    # The user is shared across tests: only the school-scoped rows are removed here.
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        await session.execute(
            delete(SchoolMembership).where(SchoolMembership.school_id == school_id)
        )
        await session.execute(delete(School).where(School.id == school_id))
        await session.commit()


@pytest.fixture
def test_app(engine):
    """A FastAPI app whose database dependency yields the test engine.

    The routes open their own connections, so writes are committed for
    real: that mirrors production and is what the endpoint tests
    exercise.
    """
    from app.db.session import get_db
    from app.main import create_app

    app = create_app()

    async def _override_get_db():
        # The session behaves like the one of production: no autoflush.
        # Without it the tests would write the rows in a different order
        # than the server does, and a bug like the deferred audit row of
        # the erasure of a school would pass here and fail there.
        async with AsyncSession(bind=engine, expire_on_commit=False, autoflush=False) as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db
    return app


@pytest.fixture
def cleanup_users(engine):
    """A fixture that removes the rows the API endpoints create.

    The endpoints commit their writes, so without this cleanup the rows
    leak from one test to the next. It runs before and after the test,
    and only removes rows the tests created: the accounts whose
    username ends in `.test` and the schools with a known name prefix.
    """
    from app.db.models import LoginAttempt, Plan, School, User

    async def _delete() -> None:
        async with AsyncSession(bind=engine, expire_on_commit=False) as session:
            # The schools first: they own the memberships, subscriptions
            # and entitlements. Every school of this database belongs to
            # the suite: the reference data it needs (the plans) lives
            # in its own table.
            await session.execute(delete(School))

            # The shared test user is kept: the fixtures that need it
            # create it again anyway, and the ones that do not would
            # break with a token that points to nobody.
            await session.execute(
                delete(User).where(
                    # The suite usernames end in ".test"; the numbered
                    # variants ("ana.test2") are the ones the endpoint
                    # creates when it repeats a name.
                    User.username.regexp_match(r"\.test\d*$"),
                    User.id != UUID(TEST_USER_ID),
                )
            )
            # The sign-in trail: the rows of one test would rate-limit the next one.
            await session.execute(delete(LoginAttempt))
            # Reference data the tests seed themselves.
            await session.execute(delete(Plan).where(Plan.code.like("p-%")))
            await session.commit()

    import asyncio

    def _run() -> None:
        loop = asyncio.new_event_loop()
        try:
            loop.run_until_complete(_delete())
        finally:
            loop.close()

    _run()
    yield
    _run()


@pytest.fixture
def client(test_app) -> Iterator[Any]:
    """A TestClient bound to the app."""
    with TestClient(test_app) as test_client:
        yield test_client


@pytest.fixture
def make_user(engine):
    """Create an account with a PIN, straight in the database.

    There is no sign-up endpoint to go through. The account comes with
    a school it belongs to, so it can sign in with the two credentials
    the product asks for.
    """
    from tests.support.users import create_test_account

    def _create(
        username: str,
        pin: str = "a good pin",
        full_name: str = "Test User",
        role: str = "school_admin",
    ):
        return create_test_account(
            engine,
            username=username,
            pin=pin,
            full_name=full_name,
            role=role,
        )

    return _create


@pytest.fixture
def platform_admin(engine) -> dict[str, str]:
    """An Authorization header for a platform admin.

    The platform team creates the schools, so those tests need this role.
    """
    import asyncio

    from app.db.enums import PlatformRoleKind
    from app.db.models import PlatformRole
    from tests.support.users import create_test_user

    username = "platform.test"
    user_id = create_test_user(
        engine,
        username=username,
        pin="a good pin",
        full_name="Platform Admin",
    )

    async def _grant() -> None:
        async with AsyncSession(bind=engine, expire_on_commit=False) as session:
            session.add(
                PlatformRole(
                    user_id=UUID(user_id),
                    role=PlatformRoleKind.PLATFORM_ADMIN,
                )
            )
            await session.commit()

    loop = asyncio.new_event_loop()
    try:
        loop.run_until_complete(_grant())
    finally:
        loop.close()

    return {"Authorization": f"Bearer {mint_token(user_id, username)}"}


@pytest.fixture
def auth_header() -> dict[str, str]:
    """A valid Authorization header for the test user."""
    return {"Authorization": f"Bearer {mint_token()}"}
