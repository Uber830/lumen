"""Tests for the plan catalog.

The catalog is public: the landing page shows it before anyone signs in.
"""

from __future__ import annotations

import uuid

import pytest

pytestmark = pytest.mark.usefixtures("cleanup_users")


async def test_the_plan_catalog_is_public(client, session_factory):
    """The landing page shows the catalog before anyone signs in."""
    code = f"p-{uuid.uuid4().hex[:8]}"
    async with session_factory() as session:
        from app.db.models import Plan

        session.add(
            Plan(
                id=uuid.uuid4(),
                code=code,
                name="Basico",
                price_cents=49000,
                currency="COP",
                interval="monthly",
                max_students=200,
                max_teachers=15,
                max_storage_gb=10,
                includes_icfes=False,
                is_active=True,
            )
        )
        await session.commit()

    response = client.get("/v1/plans")
    assert response.status_code == 200, response.text
    plans = response.json()
    # The seeded catalog may be there too; the plan just created has
    # to be among them.
    matching = [plan for plan in plans if plan["code"] == code]
    assert len(matching) == 1
    assert matching[0]["price_cents"] == 49000
    assert matching[0]["includes_icfes"] is False


async def test_an_inactive_plan_is_hidden_by_default(client, session_factory):
    code = f"p-{uuid.uuid4().hex[:8]}"
    async with session_factory() as session:
        from app.db.models import Plan

        session.add(
            Plan(
                id=uuid.uuid4(),
                code=code,
                name="Retirado",
                price_cents=1000,
                currency="COP",
                interval="monthly",
                is_active=False,
            )
        )
        await session.commit()

    listed = client.get("/v1/plans")
    assert listed.status_code == 200
    assert all(plan["code"] != code for plan in listed.json())
