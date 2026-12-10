"""Tests of the protection around the sign-in.

The three things that guard the door:

- the **message**: the same one for a wrong PIN and for a username
  that does not exist, so the endpoint cannot be used to find out who
  has an account;
- the **rate limit**: five failed attempts per minute;
- the **lock**: an account that fails too many times stops signing in.

Every attempt is written to §login_attempts§ with the username hashed.
"""

from __future__ import annotations

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db.models import LoginAttempt
from tests.support.users import sign_in

pytestmark = pytest.mark.usefixtures("cleanup_users")

# The rate limit is five attempts per minute by default.
LIMIT = 5

# The answer every failed sign-in gets.
GENERIC_MESSAGE = "El usuario, el código o el PIN no coinciden."


def _register(
    make_user,
    client,
    username: str = "ana.test",
    pin: str = "a good pin",
):
    """Create an account the way the school does, and sign in."""
    account = make_user(username=username, pin=pin, full_name="Ana Restrepo")
    body = sign_in(
        client,
        username=account.username,
        code=account.access_code,
        pin=account.pin,
    )
    return account, body


def _fail(client, account, pin: str = "wrong pin", username: str | None = None):
    """A sign-in that does not get through."""
    return client.post(
        "/v1/auth/login",
        json={
            "username": username or account.username,
            "code": account.access_code,
            "pin": pin,
        },
    )


@pytest.fixture
def low_lock_threshold(monkeypatch: pytest.MonkeyPatch) -> None:
    """Lock the account after three failures.

    The rate limit stops the endpoint after five failures in a
    minute, so the lock is only reachable over time; the test lowers
    the threshold to reach it in one go.
    """
    settings = get_settings()
    monkeypatch.setattr(settings, "login_lock_threshold", 3)
    monkeypatch.setattr(settings, "login_rate_limit_attempts", 20)


# ---------------------------------------------------------------------------
# The message
# ---------------------------------------------------------------------------


def test_a_wrong_pin_answers_a_generic_message(make_user, client):
    """The message does not say which of the three was wrong."""
    account, _ = _register(make_user, client)

    response = _fail(client, account)

    assert response.status_code == 401
    assert response.json()["detail"] == GENERIC_MESSAGE
    assert response.json()["code"] == "invalid_credentials"


def test_an_unknown_username_answers_the_same_message(make_user, client):
    """A username that does not exist answers exactly the same."""
    account, _ = _register(make_user, client)

    unknown = _fail(client, account, username="nadie.test")
    wrong = _fail(client, account, pin="otra cosa")

    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json()["detail"] == wrong.json()["detail"]


# ---------------------------------------------------------------------------
# The rate limit
# ---------------------------------------------------------------------------


def test_the_rate_limit_stops_the_sixth_attempt(make_user, client):
    """After five failures the endpoint answers 429 with a retry hint."""
    account, _ = _register(make_user, client)

    for _ in range(LIMIT):
        assert _fail(client, account).status_code == 401

    blocked = _fail(client, account)

    assert blocked.status_code == 429
    assert blocked.json()["code"] == "rate_limited"
    assert blocked.json()["retry_after"] > 0
    assert blocked.headers["Retry-After"] == str(blocked.json()["retry_after"])


def test_the_rate_limit_counts_the_username_and_the_address(make_user, client):
    """The limit is per pair: another username from the same address is free."""
    account, _ = _register(make_user, client)

    for index in range(LIMIT):
        _fail(client, account, username=f"alguien{index}.test")

    other = _fail(client, account, username="otro.test")
    assert other.status_code == 401


def test_a_successful_sign_in_is_not_rate_limited(make_user, client):
    """The limit counts the failures, not the sign-ins."""
    account, _ = _register(make_user, client)
    _fail(client, account)

    response = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": account.pin,
        },
    )

    assert response.status_code == 200


# ---------------------------------------------------------------------------
# The lock
# ---------------------------------------------------------------------------


def test_too_many_failures_lock_the_account(
    make_user, client, db_session: AsyncSession, low_lock_threshold: None
):
    """The account stops signing in and says so."""
    account, _ = _register(make_user, client)
    for _ in range(3):
        _fail(client, account)

    response = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": account.pin,
        },
    )

    assert response.status_code == 423
    assert response.json()["code"] == "account_locked"


def test_the_lock_is_only_answered_after_the_pin(
    make_user, client, db_session: AsyncSession, low_lock_threshold: None
):
    """A wrong PIN never says that the account is locked."""
    account, _ = _register(make_user, client)
    for _ in range(3):
        _fail(client, account)

    response = _fail(client, account)

    assert response.status_code == 401
    assert response.json()["code"] == "invalid_credentials"


# ---------------------------------------------------------------------------
# The trail
# ---------------------------------------------------------------------------


async def test_every_attempt_is_written_to_the_trail(make_user, client, db_session: AsyncSession):
    """The attempts are audited, with the username hashed."""
    account, _ = _register(make_user, client)
    _fail(client, account)

    result = await db_session.execute(select(LoginAttempt))
    attempts = result.scalars().all()

    assert attempts
    assert all(
        attempt.outcome in {"success", "invalid_credentials", "locked"} for attempt in attempts
    )
    # The username itself is never stored.
    assert all(account.username not in attempt.username_hash for attempt in attempts)


# ---------------------------------------------------------------------------
# Remember me
# ---------------------------------------------------------------------------


def test_remember_me_keeps_the_cookies_after_the_browser_closes(make_user, client):
    """Without it the cookies are session cookies."""
    account, _ = _register(make_user, client)

    response = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": account.pin,
            "remember_me": False,
        },
    )

    assert response.status_code == 200
    cookies = response.headers.get_list("set-cookie")
    refresh = next(cookie for cookie in cookies if cookie.startswith("lumen_refresh="))
    assert "Max-Age" not in refresh


def test_remember_me_gives_the_cookies_a_life(make_user, client):
    """With it the cookies live as long as the server allows."""
    account, _ = _register(make_user, client)

    response = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": account.pin,
            "remember_me": True,
        },
    )

    assert response.status_code == 200
    cookies = response.headers.get_list("set-cookie")
    refresh = next(cookie for cookie in cookies if cookie.startswith("lumen_refresh="))
    assert "Max-Age" in refresh
