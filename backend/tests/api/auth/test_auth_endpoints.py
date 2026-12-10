"""HTTP-level tests for the auth endpoints.

These exercise the full request path: validation, the operation layer
and the response shape the frontend consumes.

The sign-in carries three credentials: the username, the code of the
school and the PIN.
"""

from __future__ import annotations

import pytest

from tests.support.users import DEFAULT_PIN, sign_in_account

pytestmark = pytest.mark.usefixtures("cleanup_users")


def _register(make_user, client, username: str = "signup.test", pin: str = DEFAULT_PIN):
    """Create an account the way the school administrator does, and sign in."""
    account = make_user(username=username, pin=pin, full_name="Sign Up")
    return account, sign_in_account(client, account)


# ---------------------------------------------------------------------------
# The accounts
# ---------------------------------------------------------------------------


def test_nobody_creates_an_account_on_their_own(client):
    """The public registration endpoint is gone.

    The accounts are created by the platform team, from the platform
    module.
    """
    response = client.post(
        "/v1/auth/register",
        json={
            "username": "signup.test",
            "code": "123456",
            "pin": "a good pin",
            "full_name": "Sign Up",
        },
    )
    assert response.status_code == 404


def test_sign_in_returns_tokens_and_the_session(make_user, client):
    """A successful sign-in carries the tokens and the session."""
    _, body = _register(make_user, client)

    assert body["tokens"]["access_token"]
    assert body["tokens"]["refresh_token"]
    assert body["tokens"]["token_type"] == "Bearer"
    assert body["tokens"]["expires_in"] > 0

    assert body["session"]["user"]["username"] == "signup.test"
    assert body["session"]["profile"]["full_name"] == "Sign Up"
    # The account belongs to the school it was created for: the code of
    # that school is what opened the session.
    assert len(body["session"]["memberships"]) == 1
    assert body["session"]["memberships"][0]["role"] == "school_admin"
    assert body["session"]["primary_school_id"]
    assert body["session"]["platform_role"] is None


def test_the_username_is_stored_lowercased(make_user, client):
    """The username is normalized when the account is created."""
    account = make_user(username="Mixed.test", pin="a good pin")
    body = sign_in_account(client, account)
    assert body["session"]["user"]["username"] == "mixed.test"


def test_the_access_token_works_on_a_protected_route(make_user, client):
    """The token issued at sign-in authenticates the next request."""
    _, body = _register(make_user, client)
    token = body["tokens"]["access_token"]

    response = client.get(
        "/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "signup.test"


# ---------------------------------------------------------------------------
# Login
# ---------------------------------------------------------------------------


def test_login_returns_tokens(make_user, client):
    account = make_user(username="login.test", pin="the right pin")

    response = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": "the right pin",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["tokens"]["access_token"]
    assert body["tokens"]["refresh_token"]


def test_login_rejects_a_wrong_pin(make_user, client):
    account = make_user(username="login.test", pin="the right pin")

    response = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": "the wrong pin",
        },
    )
    assert response.status_code == 401


def test_login_rejects_a_wrong_code(make_user, client):
    """The code of the school is part of the credential."""
    account = make_user(username="login.test", pin="the right pin")

    response = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": "999999",
            "pin": "the right pin",
        },
    )
    assert response.status_code == 401


def test_login_rejects_an_unknown_username(client):
    response = client.post(
        "/v1/auth/login",
        json={"username": "nobody.test", "code": "123456", "pin": "whatever"},
    )
    assert response.status_code == 401


def test_login_does_not_reveal_whether_the_account_exists(make_user, client):
    """The message is the same for a wrong PIN and a missing account."""
    account = make_user(username="exists.test", pin="the right pin")

    wrong_pin = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": "wrong",
        },
    )
    unknown = client.post(
        "/v1/auth/login",
        json={"username": "missing.test", "code": "123456", "pin": "wrong"},
    )

    assert wrong_pin.status_code == unknown.status_code == 401
    assert wrong_pin.json() == unknown.json()


def test_login_is_case_insensitive_on_the_username(make_user, client):
    account = make_user(username="case.test", pin="a good pin")

    response = client.post(
        "/v1/auth/login",
        json={
            "username": "CASE.test",
            "code": account.access_code,
            "pin": "a good pin",
        },
    )
    assert response.status_code == 200


# ---------------------------------------------------------------------------
# Refresh
# ---------------------------------------------------------------------------


def test_refresh_issues_a_new_pair(make_user, client):
    """The old refresh token is revoked and a new one returned."""
    _, body = _register(make_user, client, username="refresh.test")
    old_refresh = body["tokens"]["refresh_token"]

    response = client.post("/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert response.status_code == 200
    new_body = response.json()
    assert new_body["tokens"]["refresh_token"] != old_refresh
    assert new_body["tokens"]["access_token"]


def test_refresh_rejects_an_unknown_token(client):
    response = client.post("/v1/auth/refresh", json={"refresh_token": "nope"})
    assert response.status_code == 401


def test_refresh_rejects_a_used_token(make_user, client):
    """A token can only be used once."""
    _, body = _register(make_user, client, username="once.test")
    refresh_token = body["tokens"]["refresh_token"]

    first = client.post("/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert first.status_code == 200

    second = client.post("/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert second.status_code == 401


def test_logout_revokes_the_refresh_token(make_user, client):
    """After logging out, the refresh token no longer works."""
    _, body = _register(make_user, client, username="logout.test")
    refresh_token = body["tokens"]["refresh_token"]

    logout = client.post("/v1/auth/logout", json={"refresh_token": refresh_token})
    assert logout.status_code == 200

    refreshed = client.post("/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert refreshed.status_code == 401


def test_replaying_a_refresh_token_revokes_every_session(make_user, client):
    """A replayed token means a stolen token: lock the account.

    The revocation has to survive the failed request. If the request
    rolled it back, the attacker's token would stay usable.
    """
    _, body = _register(make_user, client, username="replay.test")
    first_refresh = body["tokens"]["refresh_token"]

    rotated = client.post("/v1/auth/refresh", json={"refresh_token": first_refresh})
    assert rotated.status_code == 200
    second_refresh = rotated.json()["tokens"]["refresh_token"]

    # The client retries with the token it already used.
    replay = client.post("/v1/auth/refresh", json={"refresh_token": first_refresh})
    assert replay.status_code == 401

    # The other session is revoked too.
    other = client.post("/v1/auth/refresh", json={"refresh_token": second_refresh})
    assert other.status_code == 401


def test_logout_without_a_token_is_accepted(client):
    """Logging out when there is nothing to log out of is not an error."""
    response = client.post("/v1/auth/logout", json={})
    assert response.status_code == 200


# ---------------------------------------------------------------------------
# The PIN
# ---------------------------------------------------------------------------


def test_a_new_pin_can_be_issued(make_user, client):
    """The person asks for a new PIN and the old one stops working."""
    account, body = _register(make_user, client, username="pin.test")
    token = body["tokens"]["access_token"]

    response = client.post(
        "/v1/auth/me/pin",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200, response.text
    new_pin = response.json()["pin"]
    assert new_pin

    with_old = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": account.pin,
        },
    )
    assert with_old.status_code == 401

    with_new = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": new_pin,
        },
    )
    assert with_new.status_code == 200


# ---------------------------------------------------------------------------
# The /me endpoint
# ---------------------------------------------------------------------------


def test_me_requires_a_token(client):
    response = client.get("/v1/auth/me")
    assert response.status_code == 401


def test_me_rejects_a_garbage_token(client):
    response = client.get(
        "/v1/auth/me",
        headers={"Authorization": "Bearer not.a.jwt"},
    )
    assert response.status_code == 401


def test_me_returns_the_session_context(make_user, client):
    _, body = _register(make_user, client, username="me.test")
    token = body["tokens"]["access_token"]

    response = client.get(
        "/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "me.test"


# ---------------------------------------------------------------------------
# PATCH /me — profile updates
# ---------------------------------------------------------------------------


def test_update_me_changes_profile_fields(make_user, client):
    """A user can edit their name, last name and phone."""
    _, body = _register(make_user, client, username="edit.test")
    token = body["tokens"]["access_token"]

    response = client.patch(
        "/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"full_name": "Nombre Nuevo", "family_name": "Apellido", "phone": "3001234567"},
    )
    assert response.status_code == 200, response.text
    profile = response.json()["profile"]
    assert profile["full_name"] == "Nombre Nuevo"
    assert profile["family_name"] == "Apellido"
    assert profile["phone"] == "3001234567"


def test_update_me_changes_username(make_user, client):
    """A user can change the text they sign in with."""
    account, body = _register(make_user, client, username="old.test")
    token = body["tokens"]["access_token"]

    response = client.patch(
        "/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"username": "new.test"},
    )
    assert response.status_code == 200, response.text
    assert response.json()["user"]["username"] == "new.test"

    # The new username works for sign-in; the old one no longer exists.
    assert (
        client.post(
            "/v1/auth/login",
            json={
                "username": "new.test",
                "code": account.access_code,
                "pin": account.pin,
            },
        ).status_code
        == 200
    )


def test_update_me_rejects_a_taken_username(make_user, client):
    """Changing the username to one another account uses is a 409."""
    make_user(username="taken.test")
    _, body = _register(make_user, client, username="mine.test")
    token = body["tokens"]["access_token"]

    response = client.patch(
        "/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"username": "taken.test"},
    )
    assert response.status_code == 409


def test_update_me_requires_auth(client):
    """The endpoint is not public."""
    response = client.patch("/v1/auth/me", json={"full_name": "X"})
    assert response.status_code == 401
