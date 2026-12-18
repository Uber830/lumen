"""HTTP-level tests for the two steps of the onboarding of a school.

A school can be registered before the platform team knows who will run
it: it is created without an administrator, it stays closed (the
membership is what opens the door) and the console says it is waiting
for one. The administrator comes later, with a second call.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.enums import SchoolRole
from app.db.models import Plan, School, SchoolMembership, User

pytestmark = pytest.mark.usefixtures("cleanup_users")


async def _seed_plans(engine) -> None:
    """Seed the plan catalog if it is not there."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        existing = await session.execute(select(Plan.code))
        present = set(existing.scalars().all())
        if "basico" in present:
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


async def _create_school(client, headers, **overrides) -> dict[str, object]:
    """Register a school without an administrator."""
    response = client.post("/v1/platform/schools", headers=headers, json=_payload(**overrides))
    assert response.status_code == 201, response.text
    return response.json()


# ---------------------------------------------------------------------------
# The school without an administrator
# ---------------------------------------------------------------------------


async def test_a_school_can_be_registered_without_an_administrator(client, engine, platform_admin):
    """The team does not have to know who will run it to register the school."""
    await _seed_plans(engine)

    response = client.post("/v1/platform/schools", headers=platform_admin, json=_payload())
    assert response.status_code == 201, response.text
    body = response.json()

    assert body["school_id"]
    assert body["access_code"]
    # There is no administrator yet: the school is waiting for one.
    assert body["admin_user_id"] is None
    assert body["admin_username"] is None
    assert body["admin_pin"] is None

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        school = await session.get(School, uuid.UUID(body["school_id"]))
        assert school is not None

        memberships = await session.execute(
            select(SchoolMembership).where(
                SchoolMembership.school_id == uuid.UUID(body["school_id"])
            )
        )
        # Without a membership nobody can sign in to the school.
        assert memberships.scalars().all() == []


async def test_the_team_can_still_register_the_school_with_its_administrator(
    client, engine, platform_admin
):
    """The one-step flow keeps working: the name and the username are enough."""
    await _seed_plans(engine)

    response = client.post(
        "/v1/platform/schools",
        headers=platform_admin,
        json=_payload(admin_name="Ana Restrepo", admin_username="ana.restrepo.test"),
    )
    assert response.status_code == 201, response.text
    body = response.json()

    assert body["admin_username"] == "ana.restrepo.test"
    assert body["admin_pin"]


async def test_the_username_is_proposed_from_the_name(client, engine, platform_admin):
    """The team writes the name; the username comes out of it."""
    await _seed_plans(engine)

    response = client.post(
        "/v1/platform/schools",
        headers=platform_admin,
        json=_payload(admin_name="Lucía Ferreyra Test"),
    )
    assert response.status_code == 201, response.text
    assert response.json()["admin_username"] == "lucia.ferreyra.test"


# ---------------------------------------------------------------------------
# The administrator that comes later
# ---------------------------------------------------------------------------


async def test_the_administrator_can_be_given_later(client, engine, platform_admin):
    """The second call is what opens the door of the school."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    response = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert response.status_code == 201, response.text
    body = response.json()

    assert body["username"] == "lucia.ferreyra.test"
    assert body["pin"]
    # The first administrator runs the school.
    assert body["admin_role"] == "principal"

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        membership = await session.execute(
            select(SchoolMembership).where(
                SchoolMembership.school_id == uuid.UUID(str(school["school_id"]))
            )
        )
        row = membership.scalar_one()
        assert row.role == SchoolRole.SCHOOL_ADMIN
        assert row.admin_role == "principal"
        assert row.is_primary is True


async def test_the_administrator_signs_in_with_the_data_it_received(client, engine, platform_admin):
    """The full loop: the school waits, the administrator arrives, it enters."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    created = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert created.status_code == 201, created.text
    body = created.json()

    login = client.post(
        "/v1/auth/login",
        json={"username": body["username"], "pin": body["pin"]},
    )
    assert login.status_code == 200, login.text
    session_body = login.json()["session"]
    assert session_body["primary_school_id"] == school["school_id"]
    assert session_body["memberships"][0]["role"] == "school_admin"


async def test_a_name_that_is_already_taken_is_numbered(client, engine, platform_admin):
    """Two schools can have a coordinator with the same name."""
    await _seed_plans(engine)
    first = await _create_school(client, platform_admin)
    second = await _create_school(client, platform_admin)

    one = client.post(
        f"/v1/platform/schools/{first['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert one.status_code == 201, one.text
    assert one.json()["username"] == "lucia.ferreyra.test"

    other = client.post(
        f"/v1/platform/schools/{second['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert other.status_code == 201, other.text
    assert other.json()["username"] == "lucia.ferreyra.test2"


async def test_the_username_can_be_corrected(client, engine, platform_admin):
    """When the team writes one, that one is the username."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    response = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test", "admin_username": "coordinacion.lucia.test"},
    )
    assert response.status_code == 201, response.text
    assert response.json()["username"] == "coordinacion.lucia.test"


async def test_a_username_that_is_taken_is_refused(client, engine, platform_admin):
    """A username belongs to one person: the team is told, not corrected."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    taken = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert taken.status_code == 201, taken.text

    response = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Otra Persona", "admin_username": taken.json()["username"]},
    )
    assert response.status_code == 409, response.text


async def test_the_second_administrator_helps_instead_of_running(client, engine, platform_admin):
    """The first one runs the school; the ones after it help."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    first = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Ana Restrepo"},
    )
    assert first.status_code == 201, first.text
    assert first.json()["admin_role"] == "principal"

    second = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Camila Rojas"},
    )
    assert second.status_code == 201, second.text
    assert second.json()["admin_role"] == "secundario"


async def test_the_endpoint_needs_the_platform_role(client, engine, platform_admin):
    """A school administrator cannot give an administrator to a school."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    response = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers={"Authorization": "Bearer not-a-platform-admin"},
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert response.status_code in (401, 403)


async def test_the_school_that_does_not_exist_is_not_found(client, engine, platform_admin):
    """The endpoint does not invent a school."""
    await _seed_plans(engine)

    response = client.post(
        f"/v1/platform/schools/{uuid.uuid4()}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert response.status_code == 404


# ---------------------------------------------------------------------------
# What the console sees
# ---------------------------------------------------------------------------


async def test_the_console_sees_that_the_school_is_waiting(client, engine, platform_admin):
    """The list marks the school, and the detail says who runs it."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    school_id = str(school["school_id"])

    listing = client.get("/v1/platform/schools", headers=platform_admin)
    assert listing.status_code == 200, listing.text
    row = next(item for item in listing.json()["items"] if item["id"] == school_id)
    assert row["has_admin"] is False

    detail = client.get(f"/v1/platform/schools/{school_id}", headers=platform_admin)
    assert detail.status_code == 200, detail.text
    assert detail.json()["admins"] == []

    created = client.post(
        f"/v1/platform/schools/{school_id}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert created.status_code == 201, created.text

    listing = client.get("/v1/platform/schools", headers=platform_admin)
    row = next(item for item in listing.json()["items"] if item["id"] == school_id)
    assert row["has_admin"] is True

    detail = client.get(f"/v1/platform/schools/{school_id}", headers=platform_admin)
    admins = detail.json()["admins"]
    assert len(admins) == 1
    assert admins[0]["username"] == "lucia.ferreyra.test"
    assert admins[0]["full_name"] == "Lucía Ferreyra Test"
    assert admins[0]["admin_role"] == "principal"


async def test_the_pin_of_the_administrator_is_not_stored_in_clear(client, engine, platform_admin):
    """The database keeps the hash, as it does with every other PIN."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    created = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=platform_admin,
        json={"admin_name": "Lucía Ferreyra Test"},
    )
    assert created.status_code == 201, created.text
    body = created.json()

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await session.execute(select(User).where(User.username == body["username"]))
        row = user.scalar_one()
        assert row.pin_hash
        assert row.pin_hash != body["pin"]
