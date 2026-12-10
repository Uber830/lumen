"""User invitation endpoint tests.

These run against a real Postgres (see the fixtures in conftest.py).
They are skipped when no database is configured.

The invitation carries the username and the PIN of the new member: the
PIN travels in the answer and the database keeps only its hash.
"""

from __future__ import annotations

import uuid
from typing import Any

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Profile
from tests.conftest import TEST_USER_ID

pytestmark = pytest.mark.usefixtures("cleanup_users")


def test_invitation_creates_user_when_admin(client, auth_header, seeded_school):
    """A school_admin can invite a new teacher to their school."""
    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={
            "username": "newteacher.test",
            "full_name": "New Teacher",
            "role": "teacher",
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["username"] == "newteacher.test"
    assert body["role"] == "teacher"
    assert body["school_id"] == str(seeded_school)
    assert body["user_id"]
    assert body["membership_id"]
    assert body["pin"]


def test_invitation_rejects_duplicate_username(client, auth_header, seeded_school):
    """Re-inviting an existing username returns 409."""
    payload = {
        "username": "taken.test",
        "full_name": "Taken",
        "role": "teacher",
    }
    first = client.post("/v1/users/invitations", headers=auth_header, json=payload)
    assert first.status_code == 201, first.text

    second = client.post("/v1/users/invitations", headers=auth_header, json=payload)
    assert second.status_code == 409


def test_invitation_returns_the_pin(client, auth_header, seeded_school):
    """The invitation response carries the PIN of the new member."""
    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={
            "username": "activate.test",
            "full_name": "To Activate",
            "role": "teacher",
        },
    )
    assert response.status_code == 201, response.text
    assert response.json()["pin"]


async def test_the_invited_teacher_can_sign_in(client, auth_header, engine, seeded_school):
    """The full loop: invite a teacher, sign in with the three credentials.

    The PIN comes with the invitation, so the person can enter right
    away: there is no activation link to redeem.
    """
    from app.db.models import School

    invite = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={"username": "newteacher-login.test", "full_name": "New Teacher", "role": "teacher"},
    )
    assert invite.status_code == 201, invite.text
    pin = invite.json()["pin"]
    assert pin

    # The school code is the one of the seeded school.
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        school = await session.get(School, seeded_school)
        assert school is not None
        code = school.access_code

    sign_in_response = client.post(
        "/v1/auth/login",
        json={"username": "newteacher-login.test", "code": code, "pin": pin},
    )
    assert sign_in_response.status_code == 200, sign_in_response.text
    assert sign_in_response.json()["tokens"]["access_token"]


def test_the_invitation_can_choose_the_pin(client, auth_header, seeded_school):
    """The administrator may write the PIN down and hand it over."""
    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={
            "username": "chosen.test",
            "full_name": "Chosen",
            "role": "teacher",
            "pin": "MYPIN7",
        },
    )
    assert response.status_code == 201, response.text
    assert response.json()["pin"] == "MYPIN7"


def test_invitation_validates_payload(client, auth_header):
    """Bad payload returns 422 with validation error."""
    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={
            "username": "not a username.test",
            "full_name": "",
            "role": "wizard",
        },
    )
    assert response.status_code == 422


async def test_invitation_forbidden_when_not_school_admin(
    client, auth_header, engine, seeded_school
):
    """A teacher cannot invite new users."""
    from sqlalchemy import update

    from app.db.enums import SchoolRole
    from app.db.models import SchoolMembership

    # Demote the seeded admin to teacher. The change is committed so
    # the API (which reads through its own connection) sees it.
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        await session.execute(
            update(SchoolMembership)
            .where(
                SchoolMembership.user_id == uuid.UUID(TEST_USER_ID),
                SchoolMembership.school_id == seeded_school,
            )
            .values(role=SchoolRole.TEACHER)
        )
        await session.commit()

    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={
            "username": "new.test",
            "full_name": "New",
            "role": "student",
        },
    )
    assert response.status_code == 403


async def test_invitation_forbidden_without_membership(client, auth_header, engine):
    """A user with no membership cannot invite anyone."""
    from sqlalchemy import delete

    from app.db.models import SchoolMembership

    # Revoke every membership the test user has.
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        await session.execute(
            delete(SchoolMembership).where(SchoolMembership.user_id == uuid.UUID(TEST_USER_ID))
        )
        await session.commit()

    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={
            "username": "new.test",
            "full_name": "New",
            "role": "student",
        },
    )
    assert response.status_code == 403


def test_bulk_upload_creates_all_users(client, auth_header, seeded_school):
    """A school_admin can bulk-upload multiple teachers at once."""
    response = client.post(
        "/v1/users/bulk-upload",
        headers=auth_header,
        json={
            "invitations": [
                {"username": "t1.test", "full_name": "Teacher One", "role": "teacher"},
                {"username": "t2.test", "full_name": "Teacher Two", "role": "teacher"},
                {"username": "t3.test", "full_name": "Teacher Three", "role": "teacher"},
            ]
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert len(body["created"]) == 3
    assert body["failures"] == []
    usernames = sorted(c["username"] for c in body["created"])
    assert usernames == ["t1.test", "t2.test", "t3.test"]
    # Every created account carries its own PIN.
    assert len({c["pin"] for c in body["created"]}) == 3


async def test_bulk_upload_partial_failure_returns_per_row_errors(
    client, auth_header, engine, seeded_school
):
    """If one row fails (e.g. a duplicate username), the rest still run."""
    from app.db.models import User

    # Seed one of the three usernames so the second row collides. The
    # row is committed so the API (a separate connection) sees it.
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        session.add(
            User(
                id=uuid.uuid4(),
                username="t2.test",
                pin_hash="",
                full_name="Existing",
            )
        )
        await session.commit()

    response = client.post(
        "/v1/users/bulk-upload",
        headers=auth_header,
        json={
            "invitations": [
                {"username": "t1.test", "full_name": "Teacher One", "role": "teacher"},
                {"username": "t2.test", "full_name": "Teacher Two", "role": "teacher"},
                {"username": "t3.test", "full_name": "Teacher Three", "role": "teacher"},
            ]
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert len(body["created"]) == 2
    assert len(body["failures"]) == 1
    assert body["failures"][0]["username"] == "t2.test"
    assert "already exists" in body["failures"][0]["error"]


def test_bulk_upload_empty_list_returns_422(client, auth_header):
    """An empty invitations array is rejected."""
    response = client.post(
        "/v1/users/bulk-upload",
        headers=auth_header,
        json={"invitations": []},
    )
    assert response.status_code == 422


def test_bulk_upload_rejects_duplicate_username_within_the_file(client, auth_header, seeded_school):
    """Two rows with the same username: the first wins, the second fails.

    The duplicate is caught before it reaches the database, so it does
    not abort the batch it rides in.
    """
    response = client.post(
        "/v1/users/bulk-upload",
        headers=auth_header,
        json={
            "invitations": [
                {"username": "dup.test", "full_name": "First", "role": "teacher"},
                {"username": "DUP.test", "full_name": "Second", "role": "teacher"},
                {"username": "unique.test", "full_name": "Third", "role": "teacher"},
            ]
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert len(body["created"]) == 2
    assert len(body["failures"]) == 1
    # The username is normalized before it reaches the route, so the
    # failure reports it in lower case.
    assert body["failures"][0]["username"] == "dup.test"
    assert body["failures"][0]["index"] == "1"
    assert "Duplicate" in body["failures"][0]["error"]
    created_usernames = sorted(c["username"] for c in body["created"])
    assert created_usernames == ["dup.test", "unique.test"]


def test_bulk_upload_handles_more_rows_than_one_batch(client, auth_header, seeded_school):
    """A load larger than the batch size still creates every row.

    This crosses the _BULK_BATCH_SIZE boundary (multiple commits), so
    it exercises the batching loop rather than a single batch.
    """
    count = 120
    invitations = [
        {"username": f"bulk{i}.test", "full_name": f"Teacher {i}", "role": "teacher"}
        for i in range(count)
    ]

    response = client.post(
        "/v1/users/bulk-upload",
        headers=auth_header,
        json={"invitations": invitations},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert len(body["created"]) == count
    assert body["failures"] == []
    assert len({c["username"] for c in body["created"]}) == count


async def test_bulk_upload_failure_in_one_batch_does_not_lose_other_batches(
    client, auth_header, engine, seeded_school
):
    """A conflict in a later batch leaves earlier batches committed.

    Seed a duplicate that lands past the first batch boundary and
    confirm the rows around it (and in other batches) still persist.
    """
    from app.db.models import User

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        session.add(
            User(
                id=uuid.uuid4(),
                username="batchdup.test",
                pin_hash="",
                full_name="Existing",
            )
        )
        await session.commit()

    count = 80
    invitations = [
        {"username": f"batch{i}.test", "full_name": f"Teacher {i}", "role": "teacher"}
        for i in range(count)
    ]
    # Drop the collision at index 60, which is in the second batch.
    invitations[60] = {
        "username": "batchdup.test",
        "full_name": "Collides",
        "role": "teacher",
    }

    response = client.post(
        "/v1/users/bulk-upload",
        headers=auth_header,
        json={"invitations": invitations},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert len(body["created"]) == count - 1
    assert len(body["failures"]) == 1
    assert body["failures"][0]["username"] == "batchdup.test"
    assert body["failures"][0]["index"] == "60"


async def test_created_user_has_a_profile(
    client, auth_header, db_session: AsyncSession, seeded_school
):
    """An invitation creates the profile row alongside the user."""
    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={
            "username": "profiled.test",
            "full_name": "Profiled",
            "role": "student",
        },
    )
    assert response.status_code == 201, response.text
    user_id = uuid.UUID(response.json()["user_id"])

    profile = await db_session.execute(select(Profile).where(Profile.id == user_id))
    assert profile.scalar_one_or_none() is not None


def test_invited_username_is_normalized(client, auth_header, seeded_school):
    """Usernames are stored lowercased, so sign-ins are case-insensitive."""
    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={
            "username": "MixedCase.test",
            "full_name": "Mixed",
            "role": "student",
        },
    )
    assert response.status_code == 201, response.text
    assert response.json()["username"] == "mixedcase.test"


# ---------------------------------------------------------------------------
# Membership management: activate / deactivate
# ---------------------------------------------------------------------------


def _invite_teacher(client, auth_header, username: str) -> dict[str, Any]:
    """Invite a teacher and return the parsed response."""
    response = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={"username": username, "full_name": "A Teacher", "role": "teacher"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_members_list_reports_the_state_of_the_account(client, auth_header, seeded_school):
    """A freshly invited teacher has a PIN, so it can sign in."""
    _invite_teacher(client, auth_header, "state.test")

    members = client.get("/v1/academics/members", headers=auth_header, params={"role": "teacher"})
    assert members.status_code == 200, members.text
    row = next(m for m in members.json() if m["full_name"] == "A Teacher")
    assert row["account_activated"] is True
    assert row["username"] == "state.test"
    assert row["revoked_at"] is None


def test_a_new_pin_can_be_issued_for_a_member(client, auth_header, seeded_school):
    """The administrator re-issues the PIN of a member who lost it."""
    invited = _invite_teacher(client, auth_header, "reissue.test")

    response = client.post(
        f"/v1/users/memberships/{invited['membership_id']}/pin",
        headers=auth_header,
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["username"] == "reissue.test"
    assert body["pin"] != invited["pin"]


def test_deactivate_and_reactivate_a_teacher(client, auth_header, seeded_school):
    """Deactivating hides the teacher; reactivating brings them back."""
    invited = _invite_teacher(client, auth_header, "toggle.test")
    membership_id = invited["membership_id"]

    # Deactivate.
    off = client.patch(
        f"/v1/users/memberships/{membership_id}",
        headers=auth_header,
        json={"revoked": True},
    )
    assert off.status_code == 200, off.text
    assert off.json()["revoked"] is True

    # The default members list no longer shows them.
    active = client.get("/v1/academics/members", headers=auth_header, params={"role": "teacher"})
    assert all(m["membership_id"] != membership_id for m in active.json())

    # But include_revoked shows them as revoked.
    allrows = client.get(
        "/v1/academics/members",
        headers=auth_header,
        params={"role": "teacher", "include_revoked": "true"},
    )
    revoked_row = next(m for m in allrows.json() if m["membership_id"] == membership_id)
    assert revoked_row["revoked_at"] is not None

    # Reactivate.
    on = client.patch(
        f"/v1/users/memberships/{membership_id}",
        headers=auth_header,
        json={"revoked": False},
    )
    assert on.status_code == 200, on.text
    assert on.json()["revoked"] is False

    back = client.get("/v1/academics/members", headers=auth_header, params={"role": "teacher"})
    assert any(m["membership_id"] == membership_id for m in back.json())


async def _own_membership_id(engine, school_id) -> str:
    """The acting test user's membership id in the school."""
    from app.db.models import SchoolMembership

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        result = await session.execute(
            select(SchoolMembership).where(
                SchoolMembership.user_id == uuid.UUID(TEST_USER_ID),
                SchoolMembership.school_id == school_id,
            )
        )
        return str(result.scalar_one().id)


async def test_admin_cannot_deactivate_their_own_membership(
    client, auth_header, engine, seeded_school
):
    """The acting admin cannot revoke themselves."""
    membership_id = await _own_membership_id(engine, seeded_school)

    response = client.patch(
        f"/v1/users/memberships/{membership_id}",
        headers=auth_header,
        json={"revoked": True},
    )
    assert response.status_code == 409
    assert "your own" in response.json()["detail"].lower()


async def test_cannot_deactivate_the_last_admin(client, auth_header, engine, seeded_school):
    """The last remaining admin cannot be deactivated.

    After the acting admin revokes a second admin, they are the only
    admin left; the self-guard then also prevents removing the last one.
    """
    second = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={"username": "admin2.test", "full_name": "Admin Two", "role": "school_admin"},
    )
    assert second.status_code == 201, second.text

    # Allowed: the actor remains as an admin.
    off = client.patch(
        f"/v1/users/memberships/{second.json()['membership_id']}",
        headers=auth_header,
        json={"revoked": True},
    )
    assert off.status_code == 200, off.text

    # The actor is now the last admin; revoking themselves is refused.
    membership_id = await _own_membership_id(engine, seeded_school)
    response = client.patch(
        f"/v1/users/memberships/{membership_id}",
        headers=auth_header,
        json={"revoked": True},
    )
    assert response.status_code == 409


async def test_update_membership_requires_admin(client, auth_header, engine, seeded_school):
    """A non-admin cannot manage memberships."""
    from sqlalchemy import update

    from app.db.enums import SchoolRole
    from app.db.models import SchoolMembership

    invited = client.post(
        "/v1/users/invitations",
        headers=auth_header,
        json={"username": "victim.test", "full_name": "Victim", "role": "teacher"},
    )
    assert invited.status_code == 201, invited.text
    membership_id = invited.json()["membership_id"]

    # Demote the acting user to teacher and commit so the API sees it.
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        await session.execute(
            update(SchoolMembership)
            .where(
                SchoolMembership.user_id == uuid.UUID(TEST_USER_ID),
                SchoolMembership.school_id == seeded_school,
            )
            .values(role=SchoolRole.TEACHER)
        )
        await session.commit()

    response = client.patch(
        f"/v1/users/memberships/{membership_id}",
        headers=auth_header,
        json={"revoked": True},
    )
    assert response.status_code == 403
