"""The trail of the sign-in attempts: the rate limit and the account lock.

The username is never stored, only its HMAC, so the table is safe to
read when the sign-ins are audited: it is not a list of customers.
"""

from __future__ import annotations

import hashlib
import hmac
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import LoginAttempt, User

OUTCOME_SUCCESS = "success"
OUTCOME_INVALID = "invalid_credentials"
OUTCOME_LOCKED = "locked"


def hash_username(username: str, secret: str) -> str:
    """Keyed HMAC of a username, as a hex digest: without the secret it cannot
    be matched against a table of known hashes."""
    normalized = username.strip().lower().encode()
    return hmac.new(secret.encode(), normalized, hashlib.sha256).hexdigest()


async def record_attempt(
    session: AsyncSession,
    *,
    username_hash: str,
    ip_address: str | None,
    outcome: str,
) -> None:
    """Write one attempt into the trail."""
    session.add(
        LoginAttempt(
            id=uuid.uuid4(),
            username_hash=username_hash,
            ip_address=ip_address,
            outcome=outcome,
        )
    )
    await session.flush()


async def count_failures(
    session: AsyncSession,
    *,
    username_hash: str,
    ip_address: str | None,
    window: timedelta,
) -> int:
    """Failed attempts in the window, for the username and the address.

    Counting the address alone punishes a school behind a single NAT; counting
    the username alone lets a guesser walk away from the limit by changing
    address.
    """
    since = datetime.now(UTC) - window
    conditions = [LoginAttempt.username_hash == username_hash]
    if ip_address:
        conditions.append(LoginAttempt.ip_address == ip_address)
    else:
        conditions.append(LoginAttempt.ip_address.is_(None))

    result = await session.execute(
        select(func.count())
        .select_from(LoginAttempt)
        .where(
            LoginAttempt.created_at >= since,
            LoginAttempt.outcome != OUTCOME_SUCCESS,
            and_(*conditions),
        )
    )
    return int(result.scalar_one())


async def count_failures_by_username(
    session: AsyncSession,
    *,
    username_hash: str,
    window: timedelta,
) -> int:
    """Failed attempts of a username in the window: the lock counts the username
    alone, so a guesser who changes address on every attempt never reaches the
    threshold."""
    since = datetime.now(UTC) - window
    result = await session.execute(
        select(func.count())
        .select_from(LoginAttempt)
        .where(
            LoginAttempt.created_at >= since,
            LoginAttempt.outcome != OUTCOME_SUCCESS,
            LoginAttempt.username_hash == username_hash,
        )
    )
    return int(result.scalar_one())


async def lock_account(session: AsyncSession, user: User, *, minutes: int) -> None:
    """Lock an account for a while."""
    user.locked_until = datetime.now(UTC) + timedelta(minutes=minutes)
    await session.flush()


def is_locked(user: User) -> bool:
    """Whether the account is locked right now."""
    if user.locked_until is None:
        return False
    return user.locked_until > datetime.now(UTC)


__all__ = [
    "OUTCOME_INVALID",
    "OUTCOME_LOCKED",
    "OUTCOME_SUCCESS",
    "count_failures",
    "count_failures_by_username",
    "hash_username",
    "is_locked",
    "lock_account",
    "record_attempt",
]
