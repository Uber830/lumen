"""The erasure of a school.

The platform team can erase a school that was registered by mistake.
The erasure is physical: the school goes away with its people, its
courses and its grades. The people keep their account, but without a
membership they have no door to come in.

A school that carries data is erased only when the caller confirms:
the server answers with the figures that are about to disappear. The
audit trail keeps the record.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import AuditLog, Plan, School, SchoolMembership, User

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


async def _create_school(client, headers, **overrides) -> dict[str, object]:
    """Register a school."""
    response = client.post("/v1/platform/schools", headers=headers, json=_payload(**overrides))
    assert response.status_code == 201, response.text
    return response.json()


async def _school_with_an_admin(client, headers) -> dict[str, object]:
    """Register a school and give it its administrator."""
    school = await _create_school(client, headers)
    created = client.post(
        f"/v1/platform/schools/{school['school_id']}/admin",
        headers=headers,
        json={"admin_name": "Ana Restrepo Test"},
    )
    assert created.status_code == 201, created.text
    school["admin_username"] = created.json()["username"]
    return school


# ---------------------------------------------------------------------------
# The erasure
# ---------------------------------------------------------------------------


async def test_an_empty_school_is_erased(client, engine, platform_admin):
    """A school that was registered by mistake leaves nothing behind."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    school_id = str(school["school_id"])

    response = client.request(
        "DELETE",
        f"/v1/platform/schools/{school_id}",
        headers=platform_admin,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["school_id"] == school_id
    assert body["name"] == school.get("name", body["name"])

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        row = await session.get(School, uuid.UUID(school_id))
        assert row is None

    listing = client.get("/v1/platform/schools", headers=platform_admin)
    assert all(item["id"] != school_id for item in listing.json()["items"])


async def test_a_school_with_data_asks_for_the_confirmation(client, engine, platform_admin):
    """The figures that are about to disappear travel in the answer."""
    await _seed_plans(engine)
    school = await _school_with_an_admin(client, platform_admin)

    response = client.request(
        "DELETE",
        f"/v1/platform/schools/{school['school_id']}",
        headers=platform_admin,
    )
    assert response.status_code == 409, response.text
    body = response.json()
    assert body["code"] == "school_has_data"
    assert body["admins"] == 1

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        row = await session.get(School, uuid.UUID(str(school["school_id"])))
        assert row is not None


async def test_the_school_with_data_goes_away_with_the_confirmation(client, engine, platform_admin):
    """The school, its memberships and its people leave the network."""
    await _seed_plans(engine)
    school = await _school_with_an_admin(client, platform_admin)
    school_id = str(school["school_id"])
    username = str(school["admin_username"])

    response = client.request(
        "DELETE",
        f"/v1/platform/schools/{school_id}",
        headers=platform_admin,
        json={"confirm": True, "reason": "Alta duplicada"},
    )
    assert response.status_code == 200, response.text
    assert response.json()["admins"] == 1

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        row = await session.get(School, uuid.UUID(school_id))
        assert row is None

        memberships = await session.execute(
            select(SchoolMembership).where(SchoolMembership.school_id == uuid.UUID(school_id))
        )
        assert memberships.scalars().all() == []

        # The person keeps her account: what she loses is the door to
        # the school.
        user = await session.execute(select(User).where(User.username == username))
        assert user.scalar_one() is not None


async def test_the_erasure_is_written_in_the_audit_trail(client, engine, platform_admin):
    """The record of the school survives the school."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)
    school_id = str(school["school_id"])
    name = school.get("name")
    reason = f"Alta duplicada {uuid.uuid4().hex[:8]}"

    response = client.request(
        "DELETE",
        f"/v1/platform/schools/{school_id}",
        headers=platform_admin,
        json={"confirm": True, "reason": reason},
    )
    assert response.status_code == 200, response.text

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        events = await session.execute(
            select(AuditLog).where(
                AuditLog.event_type == "school.deleted",
                AuditLog.detail["reason"].astext == reason,
            )
        )
        row = events.scalar_one()
        assert row.level == "warning"
        assert row.detail["reason"] == reason
        if name:
            assert row.detail["name"] == name
        # The school is gone, but the record of its erasure stays.
        assert row.school_id is None


async def test_the_school_that_does_not_exist_is_not_found(client, engine, platform_admin):
    """The endpoint does not invent a school."""
    await _seed_plans(engine)

    response = client.request(
        "DELETE",
        f"/v1/platform/schools/{uuid.uuid4()}",
        headers=platform_admin,
        json={"confirm": True},
    )
    assert response.status_code == 404


async def test_only_the_platform_team_erases_a_school(client, engine, platform_admin):
    """A school cannot erase another one, nor itself."""
    await _seed_plans(engine)
    school = await _create_school(client, platform_admin)

    response = client.request(
        "DELETE",
        f"/v1/platform/schools/{school['school_id']}",
        headers={"Authorization": "Bearer not-a-platform-admin"},
        json={"confirm": True},
    )
    assert response.status_code in (401, 403)

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        row = await session.get(School, uuid.UUID(str(school["school_id"])))
        assert row is not None
