"""The PIN the administrator shares with a member of the school.

There is no activation link anymore: the PIN is the secret the person
types, and the administrator re-issues it when the member loses it.
The PIN is not stored in readable form: it is hashed, and a new one
replaces the previous one.

These run against a real Postgres (see the fixtures in conftest.py).
They are skipped when no database is configured.
"""

from __future__ import annotations

import uuid
from typing import Any

import pytest

from tests.conftest import mint_token
from tests.support.academics import SchoolFixture, seed_school_with_members

pytestmark = pytest.mark.usefixtures("cleanup_users")


def _auth(user_id: uuid.UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer {mint_token(str(user_id))}"}


async def _invite_teacher(client, school: SchoolFixture, username: str) -> dict[str, Any]:
    """Invite a teacher to the school and return the invitation body."""
    response = client.post(
        "/v1/users/invitations",
        headers=_auth(school.admin_id),
        json={"username": username, "full_name": "Pending Teacher", "role": "teacher"},
    )
    assert response.status_code == 201, response.text
    return response.json()


async def _member(client, school: SchoolFixture, user_id: uuid.UUID) -> dict[str, Any]:
    """One member of the school, as the admin sees them."""
    response = client.get("/v1/academics/members", headers=_auth(school.admin_id))
    assert response.status_code == 200, response.text
    for member in response.json():
        if member["user_id"] == str(user_id):
            return member
    raise AssertionError("the member is not in the list")


async def test_the_member_list_does_not_carry_the_pin(client, session_factory):
    """The PIN is not kept, so there is nothing for the list to show."""
    school = await seed_school_with_members(session_factory)
    invitation = await _invite_teacher(client, school, "pending-link.test")

    member = await _member(client, school, uuid.UUID(invitation["user_id"]))

    assert "pin" not in member


async def test_the_admin_can_issue_a_new_pin(client, session_factory):
    """A new PIN is issued on demand, for a member who lost it."""
    school = await seed_school_with_members(session_factory)
    invitation = await _invite_teacher(client, school, "pending-renew.test")

    response = client.post(
        f"/v1/users/memberships/{invitation['membership_id']}/pin",
        headers=_auth(school.admin_id),
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["pin"]
    assert body["pin"] != invitation["pin"]
    assert body["username"] == "pending-renew.test"


async def test_the_previous_pin_stops_working(client, session_factory):
    """The PIN is rotated: the one the admin handed over first is dead."""
    school = await seed_school_with_members(session_factory)
    invitation = await _invite_teacher(client, school, "pending-rotate.test")

    response = client.post(
        f"/v1/users/memberships/{invitation['membership_id']}/pin",
        headers=_auth(school.admin_id),
    )
    assert response.status_code == 201, response.text

    # The first PIN (the one that was handed over) no longer works.
    stale = client.post(
        "/v1/auth/login",
        json={
            "username": "pending-rotate.test",
            "code": school.access_code,
            "pin": invitation["pin"],
        },
    )
    assert stale.status_code == 401, stale.text


async def test_only_an_admin_can_issue_a_pin(client, session_factory):
    """A teacher cannot mint a PIN for somebody."""
    school = await seed_school_with_members(session_factory)
    invitation = await _invite_teacher(client, school, "pending-teacher.test")

    response = client.post(
        f"/v1/users/memberships/{invitation['membership_id']}/pin",
        headers=_auth(school.teacher_id),
    )
    assert response.status_code == 403


async def test_a_pin_for_a_member_of_another_school_is_not_found(client, session_factory):
    """The membership has to belong to the admin's own school."""
    school = await seed_school_with_members(session_factory)
    other = await seed_school_with_members(session_factory, prefix="OT")
    invitation = await _invite_teacher(client, other, "pending-other.test")

    response = client.post(
        f"/v1/users/memberships/{invitation['membership_id']}/pin",
        headers=_auth(school.admin_id),
    )
    assert response.status_code == 404
