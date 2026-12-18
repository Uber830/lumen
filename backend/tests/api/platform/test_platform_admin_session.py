"""The help session of the platform team inside a school.

A school that is starting up asks the platform team to do part of the
work: creating its students, its teachers or its administrators. While
the help lasts, the person of the platform team enters the school as
its administrator.

The session is not part of the team of the school: it does not show up
among its administrators, it expires on its own, it can be closed
before it ends and every movement goes to the audit trail.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.enums import SchoolRole
from app.db.models import AuditLog, Plan, SchoolMembership

pytestmark = pytest.mark.usefixtures("cleanup_users")


async def _seed_plans(engine) -> None:
    """Seed the plan catalog if it is not there."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        existing = await session.execute(select(Plan.code))
        if "basico" in set(existing.scalars().all()):
            return
        session.add(
            Plan(
                code="basico",
                name="Basico",
                price_cents=49000,
                currency="COP",
                interval="monthly",
                max_students=100,
                max_teachers=20,
                max_storage_gb=10,
                includes_icfes=False,
                is_active=True,
            )
        )
        await session.commit()


def _payload(**overrides) -> dict[str, object]:
    """The body of a school creation, with unique values."""
    payload: dict[str, object] = {
        "school_name": f"Colegio {uuid.uuid4().hex[:8]}",
        "short_code": f"PA{uuid.uuid4().hex[:6].upper()}",
        "plan_code": "basico",
    }
    payload.update(overrides)
    return payload


async def _create_school(client, headers) -> dict[str, object]:
    """Register a school without an administrator."""
    response = client.post("/v1/platform/schools", headers=headers, json=_payload())
    assert response.status_code == 201, response.text
    return response.json()


async def _open_session(client, headers, school_id: str, **overrides) -> dict[str, object]:
    """Open a help session in a school."""
    body: dict[str, object] = {"reason": "El colegio pide que carguemos sus estudiantes."}
    body.update(overrides)
    response = client.post(
        f"/v1/platform/schools/{school_id}/admin-session",
        headers=headers,
        json=body,
    )
    assert response.status_code == 201, response.text
    return response.json()


# ---------------------------------------------------------------------------
# The session
# ---------------------------------------------------------------------------


async def test_the_team_enters_the_school_as_its_administrator(client, engine, platform_admin):
    """The session is a membership of administrator that expires by itself."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    body = await _open_session(client, platform_admin, str(school["school_id"]))

    assert body["school_id"] == school["school_id"]
    assert body["state"] == "activo"
    assert body["reason"]
    assert body["expires_at"]

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        membership = await session.execute(
            select(SchoolMembership).where(
                SchoolMembership.id == uuid.UUID(str(body["membership_id"]))
            )
        )
        row = membership.scalar_one()
        assert row.role == SchoolRole.SCHOOL_ADMIN
        assert row.platform_session is True
        assert row.support_until is not None
        assert row.revoked_at is None


async def test_the_session_carries_the_powers_of_the_principal(client, engine, platform_admin):
    """The help is for creating the administrators of the school too."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    body = await _open_session(client, platform_admin, str(school["school_id"]))

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        membership = await session.execute(
            select(SchoolMembership).where(
                SchoolMembership.id == uuid.UUID(str(body["membership_id"]))
            )
        )
        row = membership.scalar_one()
        # The rank of the principal: it is what allows inviting another
        # administrator.
        assert row.admin_role is not None
        assert row.admin_role.value == "principal"


async def test_the_session_is_written_in_the_audit_trail(client, engine, platform_admin):
    """Every movement of the help is on the record."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    body = await _open_session(client, platform_admin, str(school["school_id"]))

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        events = await session.execute(
            select(AuditLog).where(
                AuditLog.event_type == "platform.session_started",
                AuditLog.school_id == uuid.UUID(str(school["school_id"])),
            )
        )
        row = events.scalar_one()
        assert row.school_id == uuid.UUID(str(school["school_id"]))
        assert row.level == "warning"
        assert row.detail["reason"]
        assert row.detail["username"] == "platform.test"

    closed = client.delete(
        f"/v1/platform/sessions/{body['membership_id']}",
        headers=platform_admin,
    )
    assert closed.status_code == 200, closed.text

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        events = await session.execute(
            select(AuditLog).where(
                AuditLog.event_type == "platform.session_closed",
                AuditLog.school_id == uuid.UUID(str(school["school_id"])),
            )
        )
        assert events.scalar_one() is not None


async def test_the_session_is_renewed_instead_of_duplicated(client, engine, platform_admin):
    """The same person asks twice: there is one session, with a new end."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    school_id = str(school["school_id"])

    first = await _open_session(client, platform_admin, school_id)
    second = await _open_session(client, platform_admin, school_id)

    assert first["membership_id"] == second["membership_id"]

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        rows = await session.execute(
            select(SchoolMembership).where(
                SchoolMembership.school_id == uuid.UUID(school_id),
                SchoolMembership.platform_session.is_(True),
            )
        )
        assert len(rows.scalars().all()) == 1


async def test_the_reason_is_required(client, engine, platform_admin):
    """The help always says which case it works on."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    response = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin-session",
        headers=platform_admin,
        json={"reason": "  "},
    )
    assert response.status_code == 422


async def test_only_the_platform_team_opens_a_session(client, engine, platform_admin):
    """A school cannot lend its administrator to somebody."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    response = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin-session",
        headers={"Authorization": "Bearer not-a-platform-admin"},
        json={"reason": "El colegio pide ayuda"},
    )
    assert response.status_code in (401, 403)


async def test_the_school_that_does_not_exist_is_not_found(client, engine, platform_admin):
    """The endpoint does not invent a school."""
    await _seed_plans(engine)

    response = client.post(
        f"/v1/platform/schools/{uuid.uuid4()}/admin-session",
        headers=platform_admin,
        json={"reason": "El colegio pide ayuda"},
    )
    assert response.status_code == 404


# ---------------------------------------------------------------------------
# What the session makes possible
# ---------------------------------------------------------------------------


async def test_the_team_creates_the_people_of_the_school(client, engine, platform_admin):
    """The reason of the help: a student, a teacher and an administrator."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    school_id = str(school["school_id"])
    await _open_session(client, platform_admin, school_id)

    student = client.post(
        "/v1/users/invitations",
        headers=platform_admin,
        json={
            "username": "estudiante.ayuda.test",
            "full_name": "Estudiante Ayuda",
            "role": "student",
        },
    )
    assert student.status_code == 201, student.text

    teacher = client.post(
        "/v1/users/invitations",
        headers=platform_admin,
        json={
            "username": "docente.ayuda.test",
            "full_name": "Docente Ayuda",
            "role": "teacher",
        },
    )
    assert teacher.status_code == 201, teacher.text

    admin = client.post(
        "/v1/users/invitations",
        headers=platform_admin,
        json={
            "username": "admin.ayuda.test",
            "full_name": "Administrador Ayuda",
            "role": "school_admin",
        },
    )
    assert admin.status_code == 201, admin.text

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        memberships = await session.execute(
            select(SchoolMembership).where(
                SchoolMembership.school_id == uuid.UUID(school_id),
                SchoolMembership.platform_session.is_(False),
            )
        )
        roles = {row.role for row in memberships.scalars().all()}
        assert roles == {SchoolRole.STUDENT, SchoolRole.TEACHER, SchoolRole.SCHOOL_ADMIN}


async def test_the_scope_of_the_session_is_the_school_it_helps(client, engine, platform_admin):
    """The session moves the work of the person to the school."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    school_id = str(school["school_id"])

    before = client.get("/v1/auth/me", headers=platform_admin)
    assert before.status_code == 200, before.text
    assert before.json()["primary_school_id"] is None

    await _open_session(client, platform_admin, school_id)

    after = client.get("/v1/auth/me", headers=platform_admin)
    assert after.status_code == 200, after.text
    body = after.json()
    assert body["primary_school_id"] == school_id
    assert body["memberships"][0]["platform_session"] is True
    assert body["memberships"][0]["expires_at"]


# ---------------------------------------------------------------------------
# What the session is not
# ---------------------------------------------------------------------------


async def test_the_session_is_not_part_of_the_team_of_the_school(client, engine, platform_admin):
    """The help does not make the team part of the administrators of the school."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    school_id = str(school["school_id"])
    await _open_session(client, platform_admin, school_id)

    listing = client.get("/v1/platform/schools", headers=platform_admin)
    row = next(item for item in listing.json()["items"] if item["id"] == school_id)
    # The school is still waiting for its own administrator.
    assert row["has_admin"] is False

    detail = client.get(f"/v1/platform/schools/{school_id}", headers=platform_admin)
    assert detail.json()["admins"] == []
    # The console does say that the team is inside.
    sessions = detail.json()["admin_sessions"]
    assert len(sessions) == 1
    assert sessions[0]["state"] == "activo"


async def test_the_session_can_be_closed_before_it_ends(client, engine, platform_admin):
    """The team leaves the school when the help is done."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    school_id = str(school["school_id"])
    body = await _open_session(client, platform_admin, school_id)

    closed = client.delete(
        f"/v1/platform/sessions/{body['membership_id']}",
        headers=platform_admin,
    )
    assert closed.status_code == 200, closed.text
    assert closed.json()["state"] == "cerrado"

    after = client.get("/v1/auth/me", headers=platform_admin)
    # The school is out of the reach of the person again.
    assert after.json()["primary_school_id"] is None

    panel = client.get("/v1/school/me", headers=platform_admin)
    assert panel.status_code == 403
