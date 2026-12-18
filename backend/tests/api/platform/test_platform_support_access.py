"""The support access of the platform team to a school.

While it works on a case, the team looks at a school. The access it gets
is read-only, it expires on its own and every movement goes to the audit
trail.

What is checked here:

- the access is granted, it lasts eight hours and it says why;
- the school itself never accepts the support role;
- the access expires on its own and it can be taken back;
- the movement is written in the audit trail.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.enums import PlatformRoleKind
from app.db.models import AuditLog, Course, PlatformRole, SchoolMembership
from tests.support.users import add_member, create_test_school, create_test_user

pytestmark = pytest.mark.usefixtures("cleanup_users")

# The reason the team writes down when it looks at a school.
REASON = "Caso SOL-1001: los estudiantes no ven el material"


@pytest.fixture
def a_school(engine) -> str:
    """A school the platform team can look at."""
    school_id, _ = create_test_school(engine)
    return school_id


@pytest.fixture
def another_platform_member(engine) -> str:
    """Another member of the platform team, with its own account."""
    username = "soporte.test"
    user_id = create_test_user(engine, username=username, full_name="Soporte")

    async def _grant() -> None:
        async with AsyncSession(bind=engine, expire_on_commit=False) as session:
            session.add(
                PlatformRole(
                    user_id=uuid.UUID(user_id),
                    role=PlatformRoleKind.PLATFORM_ADMIN,
                )
            )
            await session.commit()

    import asyncio

    loop = asyncio.new_event_loop()
    try:
        loop.run_until_complete(_grant())
    finally:
        loop.close()

    return user_id


def _header(user_id: str, username: str) -> dict[str, str]:
    from tests.conftest import mint_token

    return {"Authorization": f"Bearer {mint_token(user_id, username)}"}


def test_the_platform_team_grants_a_read_only_access(client, platform_admin, a_school) -> None:
    """The access is granted, it lasts eight hours and it says why."""
    response = client.post(
        f"/v1/platform/schools/{a_school}/support-access",
        headers=platform_admin,
        json={"reason": REASON},
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["school_id"] == a_school
    assert body["status"] == "activo"
    assert body["reason"] == REASON
    assert body["username"] == "platform.test"

    until = datetime.fromisoformat(body["support_until"])
    remaining = until - datetime.now(UTC)
    assert timedelta(hours=7) < remaining <= timedelta(hours=8)


def test_the_access_can_be_granted_to_another_member_of_the_team(
    client, platform_admin, a_school, another_platform_member
) -> None:
    """The team does not only look at the schools itself."""
    response = client.post(
        f"/v1/platform/schools/{a_school}/support-access",
        headers=platform_admin,
        json={"user_id": another_platform_member, "reason": REASON},
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["user_id"] == another_platform_member
    assert body["username"] == "soporte.test"


def test_the_access_is_only_for_the_platform_team(client, platform_admin, a_school, engine) -> None:
    """The people of a school do not need an access to be supported."""
    from tests.support.users import create_test_account

    account = create_test_account(engine, username="docente.test", role="teacher")

    response = client.post(
        f"/v1/platform/schools/{a_school}/support-access",
        headers=platform_admin,
        json={"user_id": account.user_id, "reason": REASON},
    )

    assert response.status_code == 422, response.text


def test_the_access_needs_a_reason(client, platform_admin, a_school) -> None:
    """An access without a reason is not an access."""
    response = client.post(
        f"/v1/platform/schools/{a_school}/support-access",
        headers=platform_admin,
        json={"reason": "   "},
    )

    assert response.status_code == 422, response.text


def test_the_school_never_accepts_the_support_role(client, engine, a_school) -> None:
    """The support role is not a role of the school: it opens nothing."""
    user_id = create_test_user(engine, username="soporte.escolar.test", full_name="Soporte")
    add_member(engine, a_school, user_id, role="support", admin_role=None)

    response = client.get(
        "/v1/school/students",
        headers=_header(user_id, "soporte.escolar.test"),
    )

    assert response.status_code == 403, response.text


async def test_the_access_expires_on_its_own(client, platform_admin, a_school, engine) -> None:
    """The access ends by itself: nobody has to take it back."""
    granted = client.post(
        f"/v1/platform/schools/{a_school}/support-access",
        headers=platform_admin,
        json={"reason": REASON},
    ).json()

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        membership = await session.get(SchoolMembership, uuid.UUID(granted["membership_id"]))
        assert membership is not None
        membership.support_until = datetime.now(UTC) - timedelta(minutes=1)
        await session.commit()

    listing = client.get(
        f"/v1/platform/support-access?school_id={a_school}",
        headers=platform_admin,
    )

    assert listing.status_code == 200, listing.text
    items = listing.json()["items"]
    assert len(items) == 1
    assert items[0]["status"] == "expirado"


def test_the_access_can_be_taken_back(client, platform_admin, a_school) -> None:
    """The team may close an access before it ends."""
    granted = client.post(
        f"/v1/platform/schools/{a_school}/support-access",
        headers=platform_admin,
        json={"reason": REASON},
    ).json()

    response = client.delete(
        f"/v1/platform/support-access/{granted['membership_id']}",
        headers=platform_admin,
    )

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "revocado"

    listing = client.get(
        f"/v1/platform/support-access?school_id={a_school}",
        headers=platform_admin,
    )
    assert listing.json()["items"][0]["status"] == "revocado"


async def test_the_movements_are_written_in_the_audit_trail(
    client, platform_admin, a_school, engine
) -> None:
    """Who asked, for which school, until when and why: it is written down."""
    granted = client.post(
        f"/v1/platform/schools/{a_school}/support-access",
        headers=platform_admin,
        json={"reason": REASON},
    ).json()
    client.delete(
        f"/v1/platform/support-access/{granted['membership_id']}",
        headers=platform_admin,
    )

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        # Only the movements of this school, and in the order they happened: the
        # trail of the platform is shared, and a query without order returns the
        # rows in an order that Postgres does not promise.
        rows = (
            (
                await session.execute(
                    select(AuditLog)
                    .where(
                        AuditLog.event_type.in_(
                            ("support.access_granted", "support.access_revoked")
                        ),
                        AuditLog.school_id == uuid.UUID(a_school),
                    )
                    .order_by(AuditLog.created_at.asc())
                )
            )
            .scalars()
            .all()
        )

    granted_rows = [row for row in rows if row.event_type == "support.access_granted"]
    revoked_rows = [row for row in rows if row.event_type == "support.access_revoked"]

    assert granted_rows, "the grant is not in the audit trail"
    assert revoked_rows, "the revoke is not in the audit trail"
    assert granted_rows[-1].school_id == uuid.UUID(a_school)
    assert granted_rows[-1].detail["reason"] == REASON
    assert granted_rows[-1].level == "warning"
    assert granted_rows[-1].actor_name


async def test_the_read_only_view_of_a_school(client, platform_admin, a_school, engine) -> None:
    """The console shows the figures, the courses and the people of the school."""
    member_id = create_test_user(engine, username="docente.soporte.test", full_name="Docente")
    add_member(engine, a_school, member_id, role="teacher", admin_role=None)

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        session.add(
            Course(
                id=uuid.uuid4(),
                school_id=uuid.UUID(a_school),
                name="7° A",
                grade_label="7°",
            )
        )
        await session.commit()

    response = client.get(
        f"/v1/platform/schools/{a_school}/support-view",
        headers=platform_admin,
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["school_id"] == a_school
    assert body["access_code"]
    assert body["teachers"] == 1
    assert [course["name"] for course in body["courses"]] == ["7° A"]
    assert [member["username"] for member in body["members"]] == ["docente.soporte.test"]
    assert body["members"][0]["role"] == "teacher"


def test_the_view_of_a_school_that_does_not_exist_is_a_404(client, platform_admin) -> None:
    """A school that was never created has no view."""
    response = client.get(
        f"/v1/platform/schools/{uuid.uuid4()}/support-view",
        headers=platform_admin,
    )

    assert response.status_code == 404


def test_the_access_of_a_school_that_does_not_exist_is_a_404(client, platform_admin) -> None:
    """There is no access to a school that does not exist."""
    response = client.post(
        f"/v1/platform/schools/{uuid.uuid4()}/support-access",
        headers=platform_admin,
        json={"reason": REASON},
    )

    assert response.status_code == 404


def test_the_endpoints_are_closed_to_everybody_else(client, engine, a_school) -> None:
    """The console of the support belongs to the platform team."""
    account = create_test_user(engine, username="profesor.test")

    response = client.get(
        f"/v1/platform/schools/{a_school}/support-view",
        headers=_header(account, "profesor.test"),
    )

    assert response.status_code == 403
