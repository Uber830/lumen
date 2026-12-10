"""Tests for the authentication flows.

The security properties under test:

- The three credentials travel together: the username, the code of the
  school and the PIN.
- A wrong PIN never reveals that the account exists.
- A refresh token is single-use: rotating it revokes the old one, and
  replaying a revoked token kills every session of that user.
- The PIN is never stored in plaintext.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.operations import (
    authenticate,
    create_user,
    find_user_by_username,
    issue_session,
    issue_user_pin,
    load_session_context,
    revoke_all_refresh_tokens,
    rotate_refresh_token,
    set_user_pin,
    unique_username,
)
from app.core.errors import AuthenticationError, ConflictError
from app.core.security import verify_pin
from app.core.tokens import decode_access_token, hash_refresh_token
from app.db.models import Profile, RefreshToken, School, SchoolMembership

pytestmark = pytest.mark.usefixtures("cleanup_users")

# The code the platform team signs in with. It is the default of the
# settings, and the suite runs in development.
PLATFORM_CODE = "000000"


async def _school_with_member(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    access_code: str = "123456",
) -> uuid.UUID:
    """A school the user belongs to, and its access code."""
    school_id = uuid.uuid4()
    session.add(
        School(
            id=school_id,
            name=f"Colegio {school_id.hex[:8]}",
            short_code=f"C{school_id.hex[:6].upper()}",
            access_code=access_code,
            status="active",
        )
    )
    session.add(
        SchoolMembership(
            id=uuid.uuid4(),
            school_id=school_id,
            user_id=user_id,
            role="school_admin",
            is_primary=True,
        )
    )
    await session.flush()
    return school_id


# ---------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------


async def test_create_user_stores_a_hashed_pin(engine):
    """The PIN is stored as an Argon2 hash, never in plaintext."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="hash.test",
            pin="correct horse battery staple",
            full_name="Hash User",
        )
        await session.commit()

        assert user.pin_hash != "correct horse battery staple"
        assert user.pin_hash.startswith("$argon2")
        assert verify_pin("correct horse battery staple", user.pin_hash)

        # The profile is created alongside the user.
        profile = await session.execute(select(Profile).where(Profile.id == user.id))
        assert profile.scalar_one_or_none() is not None


async def test_create_user_normalizes_the_username(engine):
    """Usernames are stored lowercased, so sign-ins are case-insensitive."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="MixedCase.test",
            pin="a pin",
            full_name="Mixed",
        )
        await session.commit()
        assert user.username == "mixedcase.test"


async def test_create_user_rejects_a_duplicate_username(engine):
    """The same username twice raises a conflict."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        await create_user(
            session,
            username="dupe.test",
            pin="a pin",
            full_name="First",
        )
        await session.commit()

        with pytest.raises(ConflictError):
            await create_user(
                session,
                username="dupe.test",
                pin="another pin",
                full_name="Second",
            )


async def test_create_user_can_leave_the_account_pending(engine):
    """An account without a PIN cannot sign in yet."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="pending.test",
            full_name="Pending",
        )
        await session.commit()
        assert user.pin_hash == ""


# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------


async def test_authenticate_accepts_the_three_credentials(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="auth.test",
            pin="the right pin",
            full_name="Auth",
        )
        await _school_with_member(session, user_id=user.id)
        await session.commit()

        found = await authenticate(
            session,
            username="auth.test",
            code="123456",
            pin="the right pin",
            platform_code=PLATFORM_CODE,
        )
        assert found.id == user.id


async def test_authenticate_is_case_insensitive_on_the_username(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="case.test",
            pin="a pin",
            full_name="Case",
        )
        await _school_with_member(session, user_id=user.id)
        await session.commit()

        found = await authenticate(
            session,
            username="CASE.test",
            code="123456",
            pin="a pin",
            platform_code=PLATFORM_CODE,
        )
        assert found.username == "case.test"


async def test_authenticate_rejects_a_wrong_pin(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="wrong.test",
            pin="the right pin",
            full_name="Wrong",
        )
        await _school_with_member(session, user_id=user.id)
        await session.commit()

        with pytest.raises(AuthenticationError):
            await authenticate(
                session,
                username="wrong.test",
                code="123456",
                pin="the wrong pin",
                platform_code=PLATFORM_CODE,
            )


async def test_authenticate_rejects_a_wrong_code(engine):
    """The code says which school the person enters."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="code.test",
            pin="a pin",
            full_name="Code",
        )
        await _school_with_member(session, user_id=user.id)
        await session.commit()

        with pytest.raises(AuthenticationError):
            await authenticate(
                session,
                username="code.test",
                code="999999",
                pin="a pin",
                platform_code=PLATFORM_CODE,
            )


async def test_authenticate_rejects_a_school_the_user_does_not_belong_to(engine):
    """A valid code of another school is not enough: the membership is."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        await create_user(
            session,
            username="outsider.test",
            pin="a pin",
            full_name="Outsider",
        )
        await session.commit()

        other_id = uuid.uuid4()
        session.add(
            School(
                id=other_id,
                name=f"Otro Colegio {other_id.hex[:6]}",
                short_code=f"O{other_id.hex[:6].upper()}",
                access_code="654321",
                status="active",
            )
        )
        await session.commit()

        with pytest.raises(AuthenticationError):
            await authenticate(
                session,
                username="outsider.test",
                code="654321",
                pin="a pin",
                platform_code=PLATFORM_CODE,
            )


async def test_authenticate_does_not_reveal_that_the_account_is_missing(engine):
    """An unknown username fails with the same message as a wrong PIN."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        with pytest.raises(AuthenticationError) as unknown:
            await authenticate(
                session,
                username="nobody.test",
                code="123456",
                pin="whatever",
                platform_code=PLATFORM_CODE,
            )

        user = await create_user(
            session,
            username="known.test",
            pin="the right pin",
            full_name="Known",
        )
        await _school_with_member(session, user_id=user.id)
        await session.commit()

        with pytest.raises(AuthenticationError) as wrong:
            await authenticate(
                session,
                username="known.test",
                code="123456",
                pin="the wrong pin",
                platform_code=PLATFORM_CODE,
            )

    assert unknown.value.detail == wrong.value.detail


async def test_authenticate_rejects_an_account_without_a_pin(engine):
    """An account whose PIN was never issued cannot sign in."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="invited.test",
            full_name="Invited",
        )
        await _school_with_member(session, user_id=user.id)
        await session.commit()

        with pytest.raises(AuthenticationError):
            await authenticate(
                session,
                username="invited.test",
                code="123456",
                pin="anything",
                platform_code=PLATFORM_CODE,
            )


async def test_the_platform_team_enters_with_the_platform_code(engine):
    """The platform team does not belong to a school."""
    from app.db.models import PlatformRole

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="root.test",
            pin="a pin",
            full_name="Root",
        )
        session.add(PlatformRole(user_id=user.id, role="platform_admin"))
        await session.commit()

        found = await authenticate(
            session,
            username="root.test",
            code=PLATFORM_CODE,
            pin="a pin",
            platform_code=PLATFORM_CODE,
        )
        assert found.id == user.id


# ---------------------------------------------------------------------------
# The PIN
# ---------------------------------------------------------------------------


async def test_issue_user_pin_replaces_the_pin(engine):
    """The old PIN stops working at once."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="rotate.test",
            pin="the old pin",
            full_name="Rotate",
        )
        await _school_with_member(session, user_id=user.id)
        await session.commit()

        new_pin = await issue_user_pin(session, user_id=user.id)
        await session.commit()

        assert new_pin != "the old pin"
        assert verify_pin(new_pin, user.pin_hash)

        with pytest.raises(AuthenticationError):
            await authenticate(
                session,
                username="rotate.test",
                code="123456",
                pin="the old pin",
                platform_code=PLATFORM_CODE,
            )


async def test_set_user_pin_stores_the_hash(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="setpin.test",
            full_name="Set Pin",
        )
        await session.commit()

        await set_user_pin(session, user_id=user.id, pin="a known pin")
        await session.commit()

        assert user.pin_hash != "a known pin"
        assert verify_pin("a known pin", user.pin_hash)


async def test_unique_username_numbers_a_taken_candidate(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        await create_user(
            session,
            username="taken.test",
            pin="a pin",
            full_name="Taken",
        )
        await session.commit()

        assert await unique_username(session, "taken.test") == "taken.test2"
        assert await unique_username(session, "free.test") == "free.test"


# ---------------------------------------------------------------------------
# Sessions
# ---------------------------------------------------------------------------


async def test_issue_session_creates_a_refresh_token_row(engine):
    """Only the hash of the refresh token is stored."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="session.test",
            pin="a pin",
            full_name="Session",
        )
        await session.commit()

        issued = await issue_session(session, user, user_agent="pytest")
        await session.commit()

        assert issued.refresh_token
        assert issued.refresh_token != hash_refresh_token(issued.refresh_token)

        rows = await session.execute(select(RefreshToken).where(RefreshToken.user_id == user.id))
        stored = rows.scalars().all()
        assert len(stored) == 1
        assert stored[0].token_hash == hash_refresh_token(issued.refresh_token)
        assert stored[0].revoked_at is None
        assert stored[0].user_agent == "pytest"


async def test_the_access_token_carries_the_user_id(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="claims.test",
            pin="a pin",
            full_name="Claims",
        )
        await session.commit()

        issued = await issue_session(session, user)
        await session.commit()

        claims = decode_access_token(issued.access_token.access_token)
        assert claims["sub"] == str(user.id)
        assert claims["username"] == "claims.test"


async def test_rotate_refresh_token_issues_a_new_pair(engine):
    """Rotating a refresh token returns a new one and revokes the old."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="rotate-token.test",
            pin="a pin",
            full_name="Rotate",
        )
        await session.commit()

        first = await issue_session(session, user)
        await session.commit()

        second = await rotate_refresh_token(session, first.refresh_token)
        await session.commit()

        assert second.refresh_token != first.refresh_token

        rows = await session.execute(select(RefreshToken).where(RefreshToken.user_id == user.id))
        stored = {row.token_hash: row for row in rows.scalars().all()}
        assert stored[hash_refresh_token(first.refresh_token)].revoked_at is not None
        assert stored[hash_refresh_token(second.refresh_token)].revoked_at is None


async def test_rotate_refresh_token_rejects_an_unknown_token(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        with pytest.raises(AuthenticationError):
            await rotate_refresh_token(session, "not-a-real-token")


async def test_replaying_a_revoked_refresh_token_kills_every_session(engine):
    """A token that was already used means a replay: lock the account.

    The client may legitimately present a stale token after a network
    hiccup, but the cost of guessing wrong is high: every session of
    that user is revoked.
    """
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="replay.test",
            pin="a pin",
            full_name="Replay",
        )
        await session.commit()

        first = await issue_session(session, user)
        await session.commit()
        await rotate_refresh_token(session, first.refresh_token)
        await session.commit()

        # The client retries with the token it already used.
        with pytest.raises(AuthenticationError):
            await rotate_refresh_token(session, first.refresh_token)
        await session.commit()

        # Every session of that user is now revoked.
        rows = await session.execute(select(RefreshToken).where(RefreshToken.user_id == user.id))
        for row in rows.scalars().all():
            assert row.revoked_at is not None


async def test_rotate_refresh_token_rejects_an_expired_token(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="expired.test",
            pin="a pin",
            full_name="Expired",
        )
        await session.commit()

        issued = await issue_session(session, user)
        await session.commit()

        await session.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user.id)
            .values(expires_at=datetime.now(UTC) - timedelta(hours=1))
        )
        await session.commit()

        with pytest.raises(AuthenticationError):
            await rotate_refresh_token(session, issued.refresh_token)


async def test_revoke_all_refresh_tokens(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="revoke.test",
            pin="a pin",
            full_name="Revoke",
        )
        await session.commit()

        await issue_session(session, user)
        await issue_session(session, user)
        await session.commit()

        await revoke_all_refresh_tokens(session, user.id)
        await session.commit()

        rows = await session.execute(select(RefreshToken).where(RefreshToken.user_id == user.id))
        for row in rows.scalars().all():
            assert row.revoked_at is not None


# ---------------------------------------------------------------------------
# Session context
# ---------------------------------------------------------------------------


async def test_load_session_context_returns_the_memberships(engine):
    from app.db.enums import SchoolRole

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="context.test",
            pin="a pin",
            full_name="Context",
        )
        school_id = uuid.uuid4()
        session.add(
            School(
                id=school_id,
                name=f"Context School {school_id.hex[:6]}",
                short_code=f"C{school_id.hex[:6].upper()}",
                access_code="123456",
                status="active",
            )
        )
        session.add(
            SchoolMembership(
                id=uuid.uuid4(),
                school_id=school_id,
                user_id=user.id,
                role=SchoolRole.SCHOOL_ADMIN,
                is_primary=True,
            )
        )
        await session.commit()

        context = await load_session_context(session, user.id)

        assert context.user_id == user.id
        assert context.username == "context.test"
        assert context.profile is not None
        assert context.profile.full_name == "Context"
        assert len(context.memberships) == 1
        assert context.memberships[0].role == SchoolRole.SCHOOL_ADMIN
        assert context.primary_school_id == school_id
        assert context.platform_role is None


async def test_load_session_context_prefers_the_primary_membership(engine):
    from app.db.enums import SchoolRole
    from app.db.models import School, SchoolMembership

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        user = await create_user(
            session,
            username="two.test",
            pin="a pin",
            full_name="Two",
        )

        for is_primary, role in ((False, SchoolRole.STUDENT), (True, SchoolRole.TEACHER)):
            school_id = uuid.uuid4()
            session.add(
                School(
                    id=school_id,
                    name=f"Two School {school_id.hex[:6]}",
                    short_code=f"D{school_id.hex[:6].upper()}",
                    access_code=f"{int(school_id) % 900000 + 100000:06d}",
                    status="active",
                )
            )
            session.add(
                SchoolMembership(
                    id=uuid.uuid4(),
                    school_id=school_id,
                    user_id=user.id,
                    role=role,
                    is_primary=is_primary,
                )
            )
        await session.commit()

        context = await load_session_context(session, user.id)
        assert context.primary_school_id == context.memberships[0].school_id
        assert context.memberships[0].is_primary is True


async def test_find_user_by_username_is_case_insensitive(engine):
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        await create_user(
            session,
            username="Lookup.test",
            pin="a pin",
            full_name="Lookup",
        )
        await session.commit()

        found = await find_user_by_username(session, "LOOKUP.test")
        assert found is not None
        assert found.username == "lookup.test"
