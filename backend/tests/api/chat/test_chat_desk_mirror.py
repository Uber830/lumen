"""Tests of the messages that reach the desk of the platform.

A message that a teacher writes to the administration of the school is
also a request for the team of the platform: they are the ones who
answer. The message arrives at the desk ("Soporte y auditoría") as a case
of the school, and what the team answers there travels back to the
conversation.

The properties under test:

- a message addressed to the administration opens a case at the desk;
- the platform team is told that the message arrived;
- the answer of the team goes back to the conversation of the school;
- a message between two teachers stays inside the school.
"""

from __future__ import annotations

import uuid

import pytest

from tests.conftest import mint_token
from tests.support.academics import seed_school_with_members

pytestmark = pytest.mark.usefixtures("cleanup_users")


def _auth(user_id: uuid.UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer {mint_token(str(user_id))}"}


async def _conversation_with(
    client,
    *,
    sender_id: uuid.UUID,
    member_ids: list[uuid.UUID],
    title: str,
) -> str:
    """A conversation of the school, with its members."""
    created = client.post(
        "/v1/chat/conversations",
        headers=_auth(sender_id),
        json={"title": title, "kind": "direct", "member_ids": [str(m) for m in member_ids]},
    )
    assert created.status_code == 201, created.text
    return created.json()["id"]


async def test_a_message_to_the_administration_reaches_the_desk(client, session_factory):
    """The message of the teacher is a case at the desk of the platform."""
    school = await seed_school_with_members(session_factory)
    conversation_id = await _conversation_with(
        client,
        sender_id=school.teacher_id,
        member_ids=[school.admin_id],
        title="Coordinación académica",
    )

    sent = client.post(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.teacher_id),
        json={"body": "Necesito un certificado de matrícula."},
    )
    assert sent.status_code == 201, sent.text

    cases = client.get("/v1/platform/cases")
    # Without the platform role the desk is closed: the cases of the
    # schools are not the business of anybody else.
    assert cases.status_code in (401, 403)

    async with session_factory() as session:
        from sqlalchemy import select

        from app.db.models import SupportCase, SupportMessage

        rows = (
            (
                await session.execute(
                    select(SupportCase).where(SupportCase.school_id == school.school_id)
                )
            )
            .scalars()
            .all()
        )
        assert len(rows) == 1
        case = rows[0]
        assert case.channel == "mensaje_colegio"
        assert case.chat_conversation_id == uuid.UUID(conversation_id)
        assert case.opened_by == school.teacher_id

        messages = (
            (await session.execute(select(SupportMessage).where(SupportMessage.case_id == case.id)))
            .scalars()
            .all()
        )
        assert [m.body for m in messages] == ["Necesito un certificado de matrícula."]
        assert messages[0].author_role == "colegio"


async def test_the_platform_team_is_told_that_the_message_arrived(
    client, session_factory, platform_admin
):
    """The bell of the platform team says that the message is there."""
    school = await seed_school_with_members(session_factory)
    conversation_id = await _conversation_with(
        client,
        sender_id=school.teacher_id,
        member_ids=[school.admin_id],
        title="Coordinación académica",
    )

    client.post(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.teacher_id),
        json={"body": "Un mensaje para el equipo de Lumen."},
    )

    notifications = client.get("/v1/notifications", headers=platform_admin)
    assert notifications.status_code == 200, notifications.text
    kinds = [n["kind"] for n in notifications.json()]
    assert "support_case_opened" in kinds


async def test_the_answer_of_the_desk_goes_back_to_the_conversation(
    client, session_factory, platform_admin
):
    """What the team answers in the case is read in "Mensajes"."""
    school = await seed_school_with_members(session_factory)
    conversation_id = await _conversation_with(
        client,
        sender_id=school.teacher_id,
        member_ids=[school.admin_id],
        title="Coordinación académica",
    )

    client.post(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.teacher_id),
        json={"body": "¿Nos puedes ayudar?"},
    )

    cases = client.get("/v1/platform/cases", headers=platform_admin)
    assert cases.status_code == 200, cases.text
    case = next(c for c in cases.json()["items"] if c["channel"] == "mensaje_colegio")

    answered = client.post(
        f"/v1/platform/cases/{case['id']}/messages",
        headers=platform_admin,
        json={"body": "Sí, claro. Ya lo estamos revisando."},
    )
    assert answered.status_code == 200, answered.text

    messages = client.get(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.teacher_id),
    )
    assert messages.status_code == 200, messages.text
    bodies = [m["body"] for m in messages.json()]
    assert "¿Nos puedes ayudar?" in bodies
    assert "Sí, claro. Ya lo estamos revisando." in bodies


async def _second_teacher(session_factory, school) -> uuid.UUID:
    """Another teacher of the same school."""
    from datetime import UTC, datetime

    from app.db.enums import SchoolRole
    from app.db.models import Profile, SchoolMembership, User

    teacher_id = uuid.uuid4()

    async with session_factory() as session:
        session.add(
            User(
                id=teacher_id,
                email=f"colega-{teacher_id.hex[:8]}@example.com",
                password_hash="",
                full_name="Colega",
            )
        )
        session.add(Profile(id=teacher_id, full_name="Colega"))
        session.add(
            SchoolMembership(
                id=uuid.uuid4(),
                school_id=school.school_id,
                user_id=teacher_id,
                role=SchoolRole.TEACHER,
                is_primary=True,
                joined_at=datetime.now(UTC),
            )
        )
        await session.commit()

    return teacher_id


async def test_the_answer_of_the_desk_does_not_come_back_to_the_desk(
    client, session_factory, platform_admin
):
    """The answer of the team is not a message of the school.

    It is already in the thread of the case: copying it there again
    would make the desk answer itself.
    """
    school = await seed_school_with_members(session_factory)
    conversation_id = await _conversation_with(
        client,
        sender_id=school.teacher_id,
        member_ids=[school.admin_id],
        title="Coordinación académica",
    )

    client.post(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.teacher_id),
        json={"body": "¿Nos puedes ayudar?"},
    )

    cases = client.get("/v1/platform/cases", headers=platform_admin)
    case = next(c for c in cases.json()["items"] if c["channel"] == "mensaje_colegio")

    client.post(
        f"/v1/platform/cases/{case['id']}/messages",
        headers=platform_admin,
        json={"body": "Sí, claro."},
    )

    detail = client.get(f"/v1/platform/cases/{case['id']}", headers=platform_admin)
    bodies = [m["body"] for m in detail.json()["messages"]]
    assert bodies.count("Sí, claro.") == 1
    assert bodies.count("¿Nos puedes ayudar?") == 1


async def test_a_message_between_teachers_stays_in_the_school(client, session_factory):
    """A conversation without an administrator does not reach the desk."""
    school = await seed_school_with_members(session_factory, prefix="DD")
    colleague = await _second_teacher(session_factory, school)

    conversation_id = await _conversation_with(
        client,
        sender_id=school.teacher_id,
        member_ids=[colleague],
        title="Colegas",
    )

    sent = client.post(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.teacher_id),
        json={"body": "¿Tienes la rúbrica?"},
    )
    assert sent.status_code == 201, sent.text

    async with session_factory() as session:
        from sqlalchemy import select

        from app.db.models import SupportCase

        rows = (
            (
                await session.execute(
                    select(SupportCase).where(SupportCase.school_id == school.school_id)
                )
            )
            .scalars()
            .all()
        )
        assert rows == []


async def test_the_platform_team_does_not_mirror_itself_into_the_desk(
    client, session_factory, platform_admin
):
    """The team of the platform never writes a message of the school.

    The team answers from the desk: what it writes in the thread of the
    case is already there. Even when one of them belongs to the school,
    their message is not mirrored: the desk would answer itself.
    """
    from datetime import UTC, datetime

    from sqlalchemy import select

    from app.db.enums import SchoolRole
    from app.db.models import SchoolMembership, SupportCase, SupportMessage, User

    school = await seed_school_with_members(session_factory, prefix="DP")

    # The platform admin joins the school of the test: the conversation
    # has an administrator in it, and the message of the teacher has to
    # reach the desk.
    async with session_factory() as session:
        platform_user = (
            await session.execute(select(User).where(User.email == "platform@example.com"))
        ).scalar_one()
        session.add(
            SchoolMembership(
                id=uuid.uuid4(),
                school_id=school.school_id,
                user_id=platform_user.id,
                role=SchoolRole.SCHOOL_ADMIN,
                is_primary=True,
                joined_at=datetime.now(UTC),
            )
        )
        await session.commit()
        platform_user_id = platform_user.id

    conversation_id = await _conversation_with(
        client,
        sender_id=school.teacher_id,
        member_ids=[platform_user_id],
        title="Coordinación académica",
    )

    client.post(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=_auth(school.teacher_id),
        json={"body": "¿Nos puedes ayudar?"},
    )

    # The answer of the team: it is written in the conversation, and it
    # does not open a second case nor a second message in the case.
    answered = client.post(
        f"/v1/chat/conversations/{conversation_id}/messages",
        headers=platform_admin,
        json={"body": "Sí, claro."},
    )
    assert answered.status_code == 201, answered.text

    async with session_factory() as session:
        cases = (
            (
                await session.execute(
                    select(SupportCase).where(SupportCase.school_id == school.school_id)
                )
            )
            .scalars()
            .all()
        )
        assert len(cases) == 1

        messages = (
            (
                await session.execute(
                    select(SupportMessage).where(SupportMessage.case_id == cases[0].id)
                )
            )
            .scalars()
            .all()
        )
        assert [m.body for m in messages] == ["¿Nos puedes ayudar?"]
