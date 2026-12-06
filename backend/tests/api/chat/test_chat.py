"""Tests for the chat endpoints.

A conversation is visible to its members and to nobody else, and a member of
another school cannot be added to it.
"""

from __future__ import annotations

import uuid

import pytest

from tests.conftest import mint_token
from tests.support.academics import (
    seed_school_with_members,
)

pytestmark = pytest.mark.usefixtures("cleanup_users")


def _auth(user_id: uuid.UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer {mint_token(str(user_id))}"}


async def test_a_member_creates_a_conversation(client, session_factory):
    school = await seed_school_with_members(session_factory)

    created = client.post(
        "/v1/chat/conversations",
        headers=_auth(school.teacher_id),
        json={
            "title": "Docentes de 10mo",
            "kind": "group",
            "member_ids": [str(school.admin_id)],
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["title"] == "Docentes de 10mo"

    members = client.get(
        f"/v1/chat/conversations/{created.json()['id']}/members",
        headers=_auth(school.teacher_id),
    )
    assert members.status_code == 200
    assert len(members.json()) == 2


async def test_a_non_member_does_not_see_the_conversation(client, session_factory):
    """A student who is not in the conversation sees nothing."""
    school = await seed_school_with_members(session_factory)

    created = client.post(
        "/v1/chat/conversations",
        headers=_auth(school.teacher_id),
        json={"title": "Privada", "kind": "direct"},
    )
    conversation_id = created.json()["id"]

    listed = client.get("/v1/chat/conversations", headers=_auth(school.student_id))
    assert listed.status_code == 200
    assert listed.json() == []

    messages = client.get(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.student_id),
    )
    assert messages.status_code == 403


async def test_a_member_sends_and_reads_messages(client, session_factory):
    school = await seed_school_with_members(session_factory)

    created = client.post(
        "/v1/chat/conversations",
        headers=_auth(school.teacher_id),
        json={"title": "Grupo", "member_ids": [str(school.student_id)]},
    )
    conversation_id = created.json()["id"]

    sent = client.post(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.teacher_id),
        json={"body": "Hola a todos"},
    )
    assert sent.status_code == 201, sent.text
    assert sent.json()["body"] == "Hola a todos"
    assert sent.json()["sender_name"] == "Teacher"

    listed = client.get(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.student_id),
    )
    assert listed.status_code == 200
    assert len(listed.json()) == 1


async def test_a_member_from_another_school_cannot_be_added(client, session_factory):
    """A member has to belong to the school."""
    school_a = await seed_school_with_members(session_factory, prefix="AA")
    school_b = await seed_school_with_members(session_factory, prefix="BB")

    created = client.post(
        "/v1/chat/conversations",
        headers=_auth(school_a.teacher_id),
        json={"title": "Grupo de A"},
    )
    assert created.status_code == 201, created.text

    response = client.post(
        f"/v1/chat/conversations/{created.json()['id']}/members",
        headers=_auth(school_a.teacher_id),
        params={"user_id": str(school_b.teacher_id)},
    )
    assert response.status_code == 404, response.text


async def test_the_school_admin_sees_every_conversation(client, session_factory):
    school = await seed_school_with_members(session_factory)

    client.post(
        "/v1/chat/conversations",
        headers=_auth(school.teacher_id),
        json={"title": "Docentes"},
    )

    listed = client.get("/v1/chat/conversations", headers=_auth(school.admin_id))
    assert listed.status_code == 200
    assert len(listed.json()) == 1


async def test_marking_a_conversation_as_read(client, session_factory):
    school = await seed_school_with_members(session_factory)

    created = client.post(
        "/v1/chat/conversations",
        headers=_auth(school.teacher_id),
        json={"title": "Grupo", "member_ids": [str(school.student_id)]},
    )
    conversation_id = created.json()["id"]

    response = client.post(
        f"/v1/chat/conversations/{conversation_id}/read",
        headers=_auth(school.student_id),
    )
    assert response.status_code == 204


async def test_a_conversation_from_another_school_is_invisible(client, session_factory):
    school_a = await seed_school_with_members(session_factory, prefix="AA")
    school_b = await seed_school_with_members(session_factory, prefix="BB")

    created = client.post(
        "/v1/chat/conversations",
        headers=_auth(school_b.teacher_id),
        json={"title": "Grupo de B"},
    )
    conversation_id = created.json()["id"]

    listed = client.get("/v1/chat/conversations", headers=_auth(school_a.teacher_id))
    assert listed.status_code == 200
    assert listed.json() == []

    messages = client.get(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school_a.teacher_id),
    )
    assert messages.status_code == 404
