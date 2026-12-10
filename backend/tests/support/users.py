"""Helpers shared by the test suite.

Nobody signs up on their own: the accounts are created by the platform
team or by the administrator of a school. The tests create them
straight in the database, the same way those modules do, and they sign
in through the real endpoint with the three credentials of the
product: the username, the code of the school and the PIN.
"""

from __future__ import annotations

import asyncio
import itertools
import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_pin
from app.db.models import Profile, School, SchoolMembership, User

# The PIN the test accounts use. It is a plain sentence on purpose: the
# tests are about the flow, not about the strength of a PIN.
DEFAULT_PIN = "a good pin"

# The code of the platform team. It is the default of the settings, and
# the tests run in development.
PLATFORM_CODE = "000000"

# The access codes are drawn from here, so two schools of the same run
# never share one.
_code_base = int(uuid.uuid4()) % 900000
_code_counter = itertools.count(1)


def _next_access_code() -> str:
    """An access code that no other school of this run is using."""
    return f"{(_code_base + next(_code_counter)) % 900000 + 100000:06d}"


@dataclass(frozen=True)
class TestAccount:
    """An account created by the helpers, with everything to sign in."""

    user_id: str
    username: str
    pin: str
    school_id: str
    access_code: str


def _run(work: Callable[[], Any]) -> Any:
    """Run an async callable, inside or outside a running event loop.

    A test that is already async cannot run a nested loop, so the work
    moves to a thread with its own.
    """
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        loop = asyncio.new_event_loop()
        try:
            return loop.run_until_complete(work())
        finally:
            loop.close()

    with ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(lambda: asyncio.run(work())).result()


def create_test_user(
    engine: Any,
    *,
    username: str,
    pin: str = DEFAULT_PIN,
    full_name: str = "Test User",
    email: str | None = None,
) -> str:
    """Create a user with its PIN and return its id.

    The rows are committed, because the HTTP client reads them through
    its own connection.
    """
    normalized = username.strip().lower()

    async def _create() -> str:
        async with AsyncSession(bind=engine, expire_on_commit=False) as session:
            user = User(
                id=uuid.uuid4(),
                username=normalized,
                email=email,
                pin_hash=hash_pin(pin),
                full_name=full_name,
                email_verified=True,
            )
            session.add(user)
            session.add(
                Profile(
                    id=user.id,
                    full_name=full_name,
                    locale="es-CO",
                )
            )
            await session.commit()
            return str(user.id)

    return _run(_create)


def create_test_school(
    engine: Any,
    *,
    name: str | None = None,
    short_code: str | None = None,
    access_code: str | None = None,
) -> tuple[str, str]:
    """Create a school and return its id and its access code."""
    school_id = uuid.uuid4()
    code = access_code or _next_access_code()

    async def _create() -> tuple[str, str]:
        async with AsyncSession(bind=engine, expire_on_commit=False) as session:
            session.add(
                School(
                    id=school_id,
                    name=name or f"Colegio {school_id.hex[:8]}",
                    short_code=short_code or f"T{school_id.hex[:6].upper()}",
                    access_code=code,
                    status="active",
                )
            )
            await session.commit()
            return str(school_id), code

    return _run(_create)


def add_member(
    engine: Any,
    school_id: str,
    user_id: str,
    *,
    role: str = "school_admin",
    admin_role: str | None = "principal",
) -> None:
    """Give a user a membership in a school."""

    async def _add() -> None:
        async with AsyncSession(bind=engine, expire_on_commit=False) as session:
            session.add(
                SchoolMembership(
                    id=uuid.uuid4(),
                    school_id=uuid.UUID(school_id),
                    user_id=uuid.UUID(user_id),
                    role=role,
                    admin_role=admin_role,
                    is_primary=True,
                    joined_at=datetime.now(UTC),
                )
            )
            await session.commit()

    _run(_add)


def create_test_account(
    engine: Any,
    *,
    username: str,
    pin: str = DEFAULT_PIN,
    full_name: str = "Test User",
    role: str = "school_admin",
    email: str | None = None,
) -> TestAccount:
    """Create a user, a school it belongs to, and everything to sign in.

    The three credentials are what the product asks for: the username
    says who the person is, the code says which school they enter and
    the PIN says that it is really them.
    """
    user_id = create_test_user(
        engine,
        username=username,
        pin=pin,
        full_name=full_name,
        email=email,
    )
    school_id, code = create_test_school(engine)
    add_member(engine, school_id, user_id, role=role)
    return TestAccount(
        user_id=user_id,
        username=username.strip().lower(),
        pin=pin,
        school_id=school_id,
        access_code=code,
    )


def sign_in(
    client: Any,
    *,
    username: str,
    code: str,
    pin: str = DEFAULT_PIN,
) -> dict[str, Any]:
    """Sign in with the three credentials and return the parsed response."""
    response = client.post(
        "/v1/auth/login",
        json={"username": username, "code": code, "pin": pin},
    )
    assert response.status_code == 200, response.text
    return response.json()


def sign_in_account(client: Any, account: TestAccount) -> dict[str, Any]:
    """Sign in with the credentials of an account the helpers created."""
    return sign_in(
        client,
        username=account.username,
        code=account.access_code,
        pin=account.pin,
    )


__all__ = [
    "DEFAULT_PIN",
    "PLATFORM_CODE",
    "TestAccount",
    "add_member",
    "create_test_account",
    "create_test_school",
    "create_test_user",
    "sign_in",
    "sign_in_account",
]
