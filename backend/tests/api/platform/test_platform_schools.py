"""HTTP-level tests for the platform endpoint that creates a school.

The schools are onboarded by the platform team, not by the users:
there is no public signup. The endpoint creates the school, the
administrator's account and the data of access the administrator
signs in with: the username, the PIN and the code of the school.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.enums import SchoolRole, SchoolStatus, SubscriptionStatus
from app.db.models import (
    Entitlement,
    Plan,
    SchoolMembership,
    Subscription,
    User,
)

pytestmark = pytest.mark.usefixtures("cleanup_users")


async def _seed_plans(engine) -> None:
    """Seed the plan catalog if it is not there."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        existing = await session.execute(select(Plan.code))
        present = set(existing.scalars().all())
        catalog = [
            Plan(
                code="basico",
                name="Basico",
                price_cents=49000,
                currency="COP",
                interval="monthly",
                max_students=200,
                max_teachers=15,
                max_storage_gb=10,
                includes_icfes=False,
                is_active=True,
            ),
            Plan(
                code="estandar",
                name="Estandar",
                price_cents=129000,
                currency="COP",
                interval="monthly",
                max_students=1500,
                max_teachers=None,
                max_storage_gb=100,
                includes_icfes=True,
                is_active=True,
            ),
        ]
        session.add_all([plan for plan in catalog if plan.code not in present])
        await session.commit()


def _payload(**overrides) -> dict[str, object]:
    """The body of a school creation, with unique values."""
    payload: dict[str, object] = {
        "school_name": f"Colegio {uuid.uuid4().hex[:8]}",
        "short_code": f"PL{uuid.uuid4().hex[:6].upper()}",
        "plan_code": "basico",
        "admin_username": f"platform-{uuid.uuid4().hex[:8]}",
        "admin_name": "Admin",
    }
    payload.update(overrides)
    return payload


def test_the_endpoint_requires_authentication(client):
    """It is not public."""
    response = client.post("/v1/platform/schools", json=_payload())
    assert response.status_code == 401


async def test_the_endpoint_requires_the_platform_role(client, engine, make_user):
    """A school administrator cannot create schools."""
    await _seed_plans(engine)
    make_user(username=f"admin-{uuid.uuid4().hex[:8]}.test", pin="a good pin")

    response = client.post(
        "/v1/platform/schools",
        json=_payload(),
        headers={"Authorization": "Bearer not-a-platform-admin"},
    )
    assert response.status_code in (401, 403)


async def test_it_creates_the_school_with_its_administrator(client, engine, platform_admin):
    """The school, the membership, the subscription and the entitlements."""
    await _seed_plans(engine)

    response = client.post(
        "/v1/platform/schools",
        headers=platform_admin,
        json=_payload(plan_code="estandar"),
    )
    assert response.status_code == 201, response.text
    body = response.json()

    assert body["school_id"]
    assert body["admin_user_id"]
    assert body["admin_username"]
    # The data of access travel together, so the team can print the
    # card the school receives.
    assert body["admin_pin"]
    assert body["access_code"]
    assert len(body["access_code"]) == 6
    assert body["access_code"].isdigit()

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        membership = await session.execute(
            select(SchoolMembership).where(
                SchoolMembership.school_id == uuid.UUID(body["school_id"])
            )
        )
        row = membership.scalar_one()
        assert row.role == SchoolRole.SCHOOL_ADMIN
        assert row.is_primary is True
        assert row.user_id == uuid.UUID(body["admin_user_id"])

        subscription = await session.execute(
            select(Subscription).where(Subscription.school_id == uuid.UUID(body["school_id"]))
        )
        assert subscription.scalar_one().status == SubscriptionStatus.TRIAL

        entitlement = await session.execute(
            select(Entitlement).where(Entitlement.school_id == uuid.UUID(body["school_id"]))
        )
        ent = entitlement.scalar_one()
        assert ent.plan_code == "estandar"
        assert ent.includes_icfes is True


async def test_the_administrator_account_carries_its_pin(client, engine, platform_admin):
    """The account is created with its PIN, so it can sign in right away."""
    await _seed_plans(engine)
    payload = _payload()

    response = client.post("/v1/platform/schools", headers=platform_admin, json=payload)
    assert response.status_code == 201, response.text

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await session.execute(
            select(User).where(User.username == str(payload["admin_username"]))
        )
        row = user.scalar_one()
        assert row.pin_hash
        assert row.pin_hash != response.json()["admin_pin"]


async def test_the_access_data_lets_the_administrator_sign_in(client, engine, platform_admin):
    """The flow: the platform creates the school, the admin signs in."""
    await _seed_plans(engine)
    payload = _payload()

    response = client.post("/v1/platform/schools", headers=platform_admin, json=payload)
    assert response.status_code == 201, response.text
    body = response.json()

    login = client.post(
        "/v1/auth/login",
        json={
            "username": body["admin_username"],
            "pin": body["admin_pin"],
        },
    )
    assert login.status_code == 200, login.text
    session_body = login.json()["session"]
    assert session_body["primary_school_id"] == body["school_id"]
    assert session_body["memberships"][0]["role"] == "school_admin"


async def test_a_new_pin_can_be_issued_for_the_administrator(client, engine, platform_admin):
    """The platform team re-issues the PIN of the administrator of a school."""
    await _seed_plans(engine)

    response = client.post("/v1/platform/schools", headers=platform_admin, json=_payload())
    assert response.status_code == 201, response.text
    body = response.json()

    again = client.post(
        f"/v1/platform/schools/{body['school_id']}/admin-pin",
        headers=platform_admin,
    )
    assert again.status_code == 200, again.text
    assert again.json()["username"] == body["admin_username"]
    assert again.json()["pin"] != body["admin_pin"]


async def test_it_rejects_an_unknown_plan(client, engine, platform_admin):
    """An unknown plan is a 404."""
    await _seed_plans(engine)

    response = client.post(
        "/v1/platform/schools",
        headers=platform_admin,
        json=_payload(plan_code="does-not-exist"),
    )
    assert response.status_code == 404


async def test_it_assigns_the_default_plan_when_none_is_chosen(client, engine, platform_admin):
    """The plans are not managed: the school gets the default one."""
    await _seed_plans(engine)

    payload = _payload()
    payload.pop("plan_code")

    response = client.post("/v1/platform/schools", headers=platform_admin, json=payload)
    assert response.status_code == 201, response.text

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        entitlement = await session.execute(
            select(Entitlement).where(
                Entitlement.school_id == uuid.UUID(response.json()["school_id"])
            )
        )
        # The cheapest active plan of the catalog.
        assert entitlement.scalar_one().plan_code == "basico"


async def test_it_rejects_a_taken_short_code(client, engine, platform_admin):
    """A short code that is already in use is a 409."""
    await _seed_plans(engine)
    shared_code = f"SC{uuid.uuid4().hex[:6].upper()}"

    first = client.post(
        "/v1/platform/schools",
        headers=platform_admin,
        json=_payload(short_code=shared_code),
    )
    assert first.status_code == 201, first.text

    second = client.post(
        "/v1/platform/schools",
        headers=platform_admin,
        json=_payload(short_code=shared_code),
    )
    assert second.status_code == 409


async def test_it_rejects_a_taken_admin_username(client, engine, platform_admin, make_user):
    """A username that is already registered cannot be the administrator."""
    await _seed_plans(engine)
    username = f"taken-{uuid.uuid4().hex[:8]}"
    make_user(username=username, pin="a good pin")

    response = client.post(
        "/v1/platform/schools",
        headers=platform_admin,
        json=_payload(admin_username=username),
    )
    assert response.status_code == 409


def test_it_validates_the_payload(client, platform_admin):
    """A short school name is rejected."""
    response = client.post(
        "/v1/platform/schools",
        headers=platform_admin,
        json={"school_name": "A", "short_code": "x", "plan_code": "basico"},
    )
    assert response.status_code == 422


async def test_the_listing_refuses_a_state_that_does_not_exist(client, platform_admin):
    """The states of a school are a closed vocabulary.

    There is no suspended school: the platform registers the school and
    gives it its plan, and that is all it can do with it.
    """
    response = client.get("/v1/platform/schools?status=suspended", headers=platform_admin)

    assert response.status_code == 422, response.text
    assert "active" in response.json()["available"]


async def test_the_listing_filters_by_the_states_a_school_has(client, platform_admin):
    """The filter speaks the vocabulary of the states a school has."""
    response = client.get("/v1/platform/schools?status=active", headers=platform_admin)

    assert response.status_code == 200, response.text
    assert all(item["status"] == "active" for item in response.json()["items"])


def test_the_platform_team_cannot_suspend_a_school(client, platform_admin):
    """A school is never suspended: it stays in the network or it is erased."""
    school_id = uuid.uuid4()

    assert (
        client.patch(f"/v1/platform/schools/{school_id}", headers=platform_admin).status_code == 405
    )
    # The erasure is the only way out, and it is a 404 when the school
    # does not exist: the endpoint does not invent one.
    erased = client.request(
        "DELETE",
        f"/v1/platform/schools/{school_id}",
        headers=platform_admin,
        json={"confirm": True},
    )
    assert erased.status_code == 404


def test_the_platform_api_has_no_way_to_suspend_a_school(test_app):
    """The guard of the product, checked on the API itself.

    The platform team registers a school, gives it its plan and reads
    it. Nothing that suspends it exists: a school is either in the
    network or erased, and the erasure is an endpoint of its own that
    asks for the confirmation when the school carries data.
    """
    paths = test_app.openapi()["paths"]
    school_paths = {
        path: methods for path, methods in paths.items() if path.startswith("/v1/platform/schools")
    }

    assert school_paths, "the platform has no endpoints about schools"
    for path, methods in school_paths.items():
        # The identity of the school is not editable: the team registers
        # it and gives it its plan.
        assert "patch" not in methods, path
    assert "delete" in school_paths["/v1/platform/schools/{school_id}"]


def test_the_model_has_no_suspended_school():
    """The state does not exist, so no endpoint can put a school in it."""
    assert "suspended" not in {status.value for status in SchoolStatus}
