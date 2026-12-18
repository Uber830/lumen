"""Authentication operations: the business logic behind the auth endpoints, as
plain functions over an `AsyncSession`.

Three rules shape everything here:

- the platform does not handle email: a person signs in with two
  things — the username that says who they are and the personal PIN
  that says it is really them. The school is not asked for: the scope
  of the session comes from the memberships of the person;
- never leak whether an account exists: every failure answers the
  same way and costs about the same;
- the PIN is shown once, when it is issued, and can be re-issued by
  whoever administers the school.
"""

from __future__ import annotations

import secrets
import unicodedata
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AuthenticationError, ConflictError, NotFoundError, ValidationError
from app.core.security import hash_pin, needs_rehash, verify_pin
from app.core.tokens import (
    IssuedToken,
    create_access_token,
    generate_refresh_token,
    hash_refresh_token,
    refresh_token_expiry,
)
from app.db.enums import SchoolRole
from app.db.models import (
    AcademicPeriod,
    PlatformRole,
    Profile,
    RefreshToken,
    School,
    SchoolMembership,
    User,
)

# The answer every failed sign-in gets. It never says which of the
# two credentials was wrong, nor whether the account exists.
INVALID_CREDENTIALS = "El usuario o el PIN no coinciden."

# The alphabet of the PIN: no 0/O and no 1/I, so the code can be read
# from a printed card without a mistake.
PIN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

# How long a PIN is.
PIN_LENGTH = 6

# How long an access code of a school is.
ACCESS_CODE_LENGTH = 6

# The shape a username has to have: lower-case letters, digits and
# three separators. It is what the person types, so it stays short.
USERNAME_PATTERN = r"^[a-z0-9._-]{3,40}$"


@dataclass(frozen=True, slots=True)
class IssuedSession:
    """A new session for a user: the tokens plus the session context."""

    user_id: uuid.UUID
    access_token: IssuedToken
    refresh_token: str
    refresh_expires_at: datetime


@dataclass(frozen=True, slots=True)
class UserSession:
    """The context the frontend needs after signing in."""

    user_id: uuid.UUID
    username: str
    profile: Profile | None
    memberships: list[SchoolMembership]
    platform_role: str | None
    # The branding of the primary school travels with the session, so the first
    # paint of the app already has the school's colour and logo.
    school: School | None = None
    # The academic period the school is in; the top bar shows it.
    current_period: str | None = None

    @property
    def primary_school_id(self) -> uuid.UUID | None:
        """The school the frontend should select by default."""
        return working_school_id(self.memberships)


# ---------------------------------------------------------------------------
# Credentials
# ---------------------------------------------------------------------------


def generate_access_code(length: int = ACCESS_CODE_LENGTH) -> str:
    """A random code for a school: the digits that identify it on sign-in.

    It is drawn from the digits, not from the letters, so it is easy to
    read out and to type on a phone.
    """
    return "".join(secrets.choice("0123456789") for _ in range(length))


def generate_pin(length: int = PIN_LENGTH) -> str:
    """A random PIN: the personal secret of one person.

    It is shown once, when it is issued, and it is never stored in
    clear: only its hash lives in the database.
    """
    return "".join(secrets.choice(PIN_ALPHABET) for _ in range(length))


def normalize_username(value: str) -> str:
    """The canonical form of a username: lower case and without spaces.

    The pattern is checked by the caller: this function only shapes the
    value.
    """
    return value.strip().lower()


def username_from_name(full_name: str) -> str:
    """A username candidate built from the name of a person.

    "Ana Restrepo" becomes "ana.restrepo". The accents are dropped and
    the separators that are not allowed are replaced by a dot, so the
    result has the shape of a username.
    """
    words = [w for w in unicodedata.normalize("NFKD", full_name).split() if w]
    cleaned: list[str] = []
    for word in words:
        plain = "".join(ch for ch in word if not unicodedata.combining(ch))
        plain = "".join(ch if (ch.isalnum() or ch in "._-") else "" for ch in plain)
        if plain:
            cleaned.append(plain.lower())
    candidate = ".".join(cleaned)
    return candidate[:40] if len(candidate) >= 3 else ""


def is_valid_username(value: str) -> bool:
    """Whether a username has the shape the product expects."""
    import re

    return bool(re.fullmatch(USERNAME_PATTERN, value))


async def find_user_by_username(session: AsyncSession, username: str) -> User | None:
    """Return the user with this username, case-insensitively.

    The column is lower-cased when it is written, but the lookup
    normalizes too: a row a legacy import left with mixed case is still
    found, or the account would be locked out of its own login.
    """
    normalized = normalize_username(username)
    result = await session.execute(select(User).where(func.lower(User.username) == normalized))
    return result.scalar_one_or_none()


async def has_platform_role(session: AsyncSession, user_id: uuid.UUID) -> bool:
    """Whether the user is part of the platform team."""
    result = await session.execute(
        select(PlatformRole.user_id).where(PlatformRole.user_id == user_id).limit(1)
    )
    return result.scalar_one_or_none() is not None


async def get_user(session: AsyncSession, user_id: uuid.UUID) -> User | None:
    """Return a user by id, or None."""
    result = await session.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


def working_school_id(memberships: list[SchoolMembership]) -> uuid.UUID | None:
    """The school the person is working in right now.

    A help session of the platform team wins: while it lasts, the
    person works on that school. Otherwise the primary membership
    wins, and without it the first membership is the school.

    A support membership does not count: the platform team looks at a
    school from the console of the support, not from the school itself.
    """
    operational = [
        membership
        for membership in memberships
        if membership.role != SchoolRole.SUPPORT and membership.revoked_at is None
    ]
    helping = next((m for m in operational if m.platform_session), None)
    if helping is not None:
        return helping.school_id
    primary = next((m for m in operational if m.is_primary), None)
    if primary is not None:
        return primary.school_id
    return operational[0].school_id if operational else None


async def load_session_context(
    session: AsyncSession,
    user_id: uuid.UUID,
) -> UserSession:
    """Load what the frontend needs to render the signed-in state: the user, their
    profile, their active memberships and their platform role."""
    user = await get_user(session, user_id)
    if user is None:
        raise NotFoundError("User not found.")

    profile_result = await session.execute(select(Profile).where(Profile.id == user_id))
    profile = profile_result.scalar_one_or_none()

    memberships_result = await session.execute(
        select(SchoolMembership)
        .where(
            SchoolMembership.user_id == user_id,
            SchoolMembership.revoked_at.is_(None),
            # The support look is a record, not a membership: the
            # person does not work in that school.
            SchoolMembership.role != SchoolRole.SUPPORT,
            # A temporary membership that ended does not count anymore.
            or_(
                SchoolMembership.support_until.is_(None),
                SchoolMembership.support_until > datetime.now(UTC),
            ),
        )
        .order_by(
            SchoolMembership.is_primary.desc(),
            SchoolMembership.joined_at.asc(),
        )
    )

    platform_result = await session.execute(
        select(PlatformRole).where(PlatformRole.user_id == user_id)
    )
    platform_role = platform_result.scalar_one_or_none()

    memberships = list(memberships_result.scalars().all())

    # The branding travels with the session, so the app paints itself with the
    # school's colours and logo on the very first frame.
    school = await _load_primary_school(session, memberships)
    current_period = await _load_current_period(session, memberships)

    return UserSession(
        user_id=user.id,
        username=user.username,
        profile=profile,
        memberships=memberships,
        platform_role=platform_role.role.value if platform_role else None,
        school=school,
        current_period=current_period,
    )


async def _load_current_period(
    session: AsyncSession,
    memberships: list[SchoolMembership],
) -> str | None:
    """The name of the period the school is in, if it has one open."""
    school_id = working_school_id(memberships)
    if school_id is None:
        return None

    result = await session.execute(
        select(AcademicPeriod)
        .where(
            AcademicPeriod.school_id == school_id,
            AcademicPeriod.is_current.is_(True),
        )
        .limit(1)
    )
    period = result.scalar_one_or_none()
    return period.name if period else None


async def _load_primary_school(
    session: AsyncSession,
    memberships: list[SchoolMembership],
) -> School | None:
    """The school the session is about, or None: the help session of the
    platform team wins, otherwise the primary membership does."""
    school_id = working_school_id(memberships)
    if school_id is None:
        return None

    result = await session.execute(select(School).where(School.id == school_id))
    return result.scalar_one_or_none()


async def update_profile(
    session: AsyncSession,
    user_id: uuid.UUID,
    changes: dict[str, object],
) -> User:
    """Apply a partial update to a user's profile.

    `changes` is what the caller actually sent (`model_dump(exclude_unset=True)`), so
    an omitted field is untouched and an explicit null clears it. full_name is NOT
    NULL, so a null or blank is ignored. The username is the way the person
    signs in, so it is checked for uniqueness. Returns the user, profile refreshed.
    """
    user = await get_user(session, user_id)
    if user is None:
        raise NotFoundError("User not found.")

    profile_result = await session.execute(select(Profile).where(Profile.id == user_id))
    profile = profile_result.scalar_one_or_none()
    if profile is None:
        raise NotFoundError("Profile not found.")

    # --- Username (on the user, unique) --------------------------------
    if "username" in changes:
        new_username = changes["username"]
        if new_username is None or not str(new_username).strip():
            raise ValidationError("The username cannot be empty.", code="invalid_username")
        normalized = normalize_username(str(new_username))
        if not is_valid_username(normalized):
            raise ValidationError(
                "The username can only have lower-case letters, digits, dots, "
                "hyphens and underscores.",
                code="invalid_username",
            )
        if normalized != user.username:
            existing = await find_user_by_username(session, normalized)
            if existing is not None and existing.id != user_id:
                raise ConflictError("A user with that username already exists.")
            user.username = normalized

    # --- Profile fields ------------------------------------------------
    if "full_name" in changes:
        # full_name is NOT NULL; only overwrite with a real value.
        value = changes["full_name"]
        if value is not None and str(value).strip():
            profile.full_name = str(value).strip()
    for field in ("given_name", "family_name", "phone", "avatar_url"):
        if field in changes:
            setattr(profile, field, changes[field])

    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("A user with that username already exists.") from exc

    return user


# ---------------------------------------------------------------------------
# Accounts
# ---------------------------------------------------------------------------


async def create_user(
    session: AsyncSession,
    *,
    username: str,
    full_name: str,
    pin: str | None = None,
    email: str | None = None,
) -> User:
    """Create a user and their profile.

    Nobody signs up on their own: the platform team or the school
    administrator creates the accounts. The username is the way the
    person signs in, so it has to be unique; the PIN is stored hashed.
    Raises ConflictError when the username is already taken.
    """
    normalized = normalize_username(username)
    if not is_valid_username(normalized):
        raise ValidationError(
            "The username can only have lower-case letters, digits, dots, hyphens and underscores.",
            code="invalid_username",
        )

    existing = await find_user_by_username(session, normalized)
    if existing is not None:
        raise ConflictError("A user with that username already exists.")

    normalized_email = email.strip().lower() if email and email.strip() else None

    user = User(
        id=uuid.uuid4(),
        username=normalized,
        email=normalized_email,
        # An account without a PIN cannot sign in yet: whoever creates it
        # issues the PIN right away.
        pin_hash=hash_pin(pin) if pin else "",
        full_name=full_name,
        email_verified=False,
    )
    session.add(user)
    session.add(
        Profile(
            id=user.id,
            full_name=full_name,
            locale="es-CO",
        )
    )

    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("A user with that username already exists.") from exc

    return user


async def issue_user_pin(session: AsyncSession, *, user_id: uuid.UUID) -> str:
    """Issue a new PIN for a person and return it in clear.

    The plaintext travels only in this answer: the database keeps the
    hash. The previous PIN stops working at once.
    """
    user = await get_user(session, user_id)
    if user is None:
        raise NotFoundError("User not found.")

    pin = generate_pin()
    user.pin_hash = hash_pin(pin)
    await session.flush()
    return pin


async def set_user_pin(session: AsyncSession, *, user_id: uuid.UUID, pin: str) -> None:
    """Set the PIN of a person to a known value."""
    user = await get_user(session, user_id)
    if user is None:
        raise NotFoundError("User not found.")
    user.pin_hash = hash_pin(pin)
    await session.flush()


async def unique_username(session: AsyncSession, candidate: str) -> str:
    """A username that is free, numbered when the candidate is taken."""
    normalized = normalize_username(candidate)
    if not is_valid_username(normalized):
        normalized = "usuario"
    if await find_user_by_username(session, normalized) is None:
        return normalized
    for suffix in range(2, 100):
        option = f"{normalized[:36]}{suffix}"
        if await find_user_by_username(session, option) is None:
            return option
    raise ConflictError("Could not find a free username for this account.")


# ---------------------------------------------------------------------------
# Login and sessions
# ---------------------------------------------------------------------------


async def authenticate(
    session: AsyncSession,
    *,
    username: str,
    pin: str,
) -> User:
    """Verify the two credentials and return the user.

    The username says *who* the person is and the PIN says that it is
    really them. Every failure raises the same error, so the answer
    cannot be used to find out which accounts exist.

    The school is not one of the credentials: the username is unique in
    the whole platform, so it already says where the person enters. The
    scope of the session comes from their memberships, and the school
    they work in is the primary one (or the first, when there is none).
    """
    normalized = normalize_username(username)
    clean_pin = pin.strip()

    # The person.
    user = await find_user_by_username(session, normalized)

    # The PIN. An unknown user hashes a dummy value so the failure
    # costs about the same as a wrong PIN.
    if user is None:
        hash_pin(clean_pin or "lumen")
        raise AuthenticationError(INVALID_CREDENTIALS)
    if not verify_pin(clean_pin, user.pin_hash):
        raise AuthenticationError(INVALID_CREDENTIALS)

    # The scope. The platform team enters the platform; everybody else
    # enters a school they belong to. An account with neither has
    # nowhere to enter, so it does not get a session.
    if not await has_a_scope(session, user.id):
        raise AuthenticationError(INVALID_CREDENTIALS)

    if needs_rehash(user.pin_hash):
        # The stored hash was made with older parameters; upgrade it now
        # that we have the plaintext.
        user.pin_hash = hash_pin(clean_pin)
    user.last_login_at = datetime.now(UTC)
    await session.flush()

    return user


async def has_a_scope(session: AsyncSession, user_id: uuid.UUID) -> bool:
    """Whether the account has somewhere to enter: a school of its own, or the platform.

    It is what tells a real member apart from a row that outlived its
    memberships: such an account has a valid PIN, but a session with
    nothing to show.
    """
    if await has_platform_role(session, user_id):
        return True
    return await primary_membership(session, user_id) is not None


async def issue_session(
    session: AsyncSession,
    user: User,
    *,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> IssuedSession:
    """Create a new session: an access token and a refresh token."""
    access = create_access_token(user_id=user.id, username=user.username)

    refresh_token, refresh_hash = generate_refresh_token()
    refresh_expires_at = refresh_token_expiry()
    session.add(
        RefreshToken(
            id=uuid.uuid4(),
            user_id=user.id,
            token_hash=refresh_hash,
            expires_at=refresh_expires_at,
            user_agent=user_agent,
            ip_address=ip_address,
        )
    )
    await session.flush()

    return IssuedSession(
        user_id=user.id,
        access_token=access,
        refresh_token=refresh_token,
        refresh_expires_at=refresh_expires_at,
    )


async def rotate_refresh_token(
    session: AsyncSession,
    token: str,
    *,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> IssuedSession:
    """Exchange a refresh token for a new pair.

    The old token is revoked, so a stolen token is usable at most
    once. Raises AuthenticationError when the token is unknown, revoked
    or expired.
    """
    token_hash = hash_refresh_token(token)
    now = datetime.now(UTC)

    # Claiming the token is a single statement: two requests presenting the same
    # token race, and a read followed by a write would let both through and hand out
    # two live tokens, which is exactly what the rotation prevents.
    claimed = await session.execute(
        update(RefreshToken)
        .where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked_at.is_(None),
        )
        .values(revoked_at=now)
        .returning(RefreshToken.user_id, RefreshToken.expires_at)
    )
    row = claimed.first()

    if row is None:
        # Unknown, or already used: a replayed token may be a stolen one, so
        # revoking every session of the user is the safe answer.
        known = await session.execute(
            select(RefreshToken.user_id).where(RefreshToken.token_hash == token_hash)
        )
        user_id = known.scalar_one_or_none()
        if user_id is not None:
            await revoke_all_refresh_tokens(session, user_id)
        raise AuthenticationError("Invalid or expired refresh token.")

    if row.expires_at < now:
        raise AuthenticationError("Invalid or expired refresh token.")

    user = await get_user(session, row.user_id)
    if user is None:
        raise AuthenticationError("Invalid or expired refresh token.")

    access = create_access_token(user_id=user.id, username=user.username)
    refresh_token_value, refresh_hash = generate_refresh_token()
    refresh_expires_at = refresh_token_expiry()
    session.add(
        RefreshToken(
            id=uuid.uuid4(),
            user_id=user.id,
            token_hash=refresh_hash,
            expires_at=refresh_expires_at,
            user_agent=user_agent,
            ip_address=ip_address,
        )
    )
    await session.flush()

    return IssuedSession(
        user_id=user.id,
        access_token=access,
        refresh_token=refresh_token_value,
        refresh_expires_at=refresh_expires_at,
    )


async def revoke_refresh_token(session: AsyncSession, token: str) -> None:
    """Revoke a single refresh token. Unknown tokens are ignored."""
    token_hash = hash_refresh_token(token)
    await session.execute(
        update(RefreshToken)
        .where(RefreshToken.token_hash == token_hash, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=datetime.now(UTC))
    )


async def revoke_all_refresh_tokens(session: AsyncSession, user_id: uuid.UUID) -> None:
    """Revoke every active refresh token of a user."""
    await session.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=datetime.now(UTC))
    )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


async def has_school_membership(
    session: AsyncSession,
    user_id: uuid.UUID,
    school_id: uuid.UUID,
) -> bool:
    """Return True when the user has an active membership in the school."""
    result = await session.execute(
        select(SchoolMembership.id).where(
            SchoolMembership.user_id == user_id,
            SchoolMembership.school_id == school_id,
            SchoolMembership.revoked_at.is_(None),
        )
    )
    return result.scalar_one_or_none() is not None


async def primary_membership(
    session: AsyncSession,
    user_id: uuid.UUID,
) -> SchoolMembership | None:
    """Return the user's primary active membership, if any."""
    result = await session.execute(
        select(SchoolMembership)
        .where(
            SchoolMembership.user_id == user_id,
            SchoolMembership.revoked_at.is_(None),
            # A temporary membership that ended does not count anymore.
            or_(
                SchoolMembership.support_until.is_(None),
                SchoolMembership.support_until > datetime.now(UTC),
            ),
        )
        .order_by(
            SchoolMembership.is_primary.desc(),
            SchoolMembership.joined_at.asc(),
        )
        .limit(1)
    )
    return result.scalar_one_or_none()


def is_school_admin(membership: SchoolMembership | None) -> bool:
    """Return True when the membership grants the school_admin role."""
    return membership is not None and membership.role == SchoolRole.SCHOOL_ADMIN


__all__ = [
    "ACCESS_CODE_LENGTH",
    "INVALID_CREDENTIALS",
    "PIN_ALPHABET",
    "PIN_LENGTH",
    "USERNAME_PATTERN",
    "IssuedSession",
    "UserSession",
    "authenticate",
    "create_user",
    "find_user_by_username",
    "generate_access_code",
    "generate_pin",
    "get_user",
    "has_a_scope",
    "has_platform_role",
    "has_school_membership",
    "is_school_admin",
    "is_valid_username",
    "issue_user_pin",
    "issue_session",
    "load_session_context",
    "normalize_username",
    "primary_membership",
    "revoke_all_refresh_tokens",
    "revoke_refresh_token",
    "rotate_refresh_token",
    "set_user_pin",
    "unique_username",
    "update_profile",
    "username_from_name",
    "working_school_id",
]
