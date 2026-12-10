"""Tests for the core primitives: PIN hashing and token issuance."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.core.security import hash_pin, needs_rehash, verify_pin
from app.core.tokens import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_refresh_token,
)

# ---------------------------------------------------------------------------
# PIN hashing
# ---------------------------------------------------------------------------


def test_hash_pin_produces_a_different_hash_each_time():
    """Argon2 salts every hash, so the same PIN hashes differently."""
    first = hash_pin("correct horse battery staple")
    second = hash_pin("correct horse battery staple")
    assert first != second
    assert first.startswith("$argon2")


def test_hash_pin_never_stores_the_plaintext():
    pin = "correct horse battery staple"
    assert pin not in hash_pin(pin)


def test_verify_pin_accepts_the_right_pin():
    pin = "correct horse battery staple"
    assert verify_pin(pin, hash_pin(pin)) is True


def test_verify_pin_rejects_the_wrong_pin():
    stored = hash_pin("correct horse battery staple")
    assert verify_pin("wrong pin", stored) is False


def test_verify_pin_rejects_a_malformed_hash():
    """A corrupt hash must fail closed, not raise."""
    assert verify_pin("anything", "not-a-hash") is False


def test_verify_pin_rejects_an_empty_hash():
    """An account whose PIN was never issued cannot sign in."""
    assert verify_pin("anything", "") is False


def test_hash_pin_rejects_an_empty_pin():
    with pytest.raises(ValueError):
        hash_pin("")


def test_needs_rehash_is_false_for_a_fresh_hash():
    assert needs_rehash(hash_pin("whatever")) is False


def test_needs_rehash_is_true_for_a_corrupt_hash():
    assert needs_rehash("not-a-hash") is True


# ---------------------------------------------------------------------------
# The database URL
# ---------------------------------------------------------------------------


def test_a_bare_postgresql_url_gets_the_async_driver():
    """The URL people copy from the dashboard is `postgresql://`.

    SQLAlchemy would default to psycopg2, which is not installed. The
    application is async, so asyncpg is the right driver.
    """
    from app.config import Settings

    settings = Settings(
        database_url="postgresql://user:pass@host:5432/db",
        database_url_override=None,
    )
    assert settings.effective_database_url == "postgresql+asyncpg://user:pass@host:5432/db"


def test_an_explicit_driver_is_left_alone():
    from app.config import Settings

    settings = Settings(database_url="postgresql+asyncpg://user:pass@host:5432/db")
    assert settings.effective_database_url == "postgresql+asyncpg://user:pass@host:5432/db"


def test_the_override_wins_over_the_url():
    from app.config import Settings

    settings = Settings(
        database_url="postgresql://a:pass@host:5432/a",
        database_url_override="postgresql://b:pass@host:5432/b",
    )
    assert settings.effective_database_url == "postgresql+asyncpg://b:pass@host:5432/b"


def test_a_missing_url_is_a_service_unavailable():
    from app.config import Settings
    from app.core.errors import ServiceUnavailableError

    settings = Settings(database_url="", database_url_override=None)
    with pytest.raises(ServiceUnavailableError):
        _ = settings.effective_database_url


# ---------------------------------------------------------------------------
# Access tokens
# ---------------------------------------------------------------------------


def test_create_access_token_carries_the_expected_claims():
    user_id = uuid.uuid4()
    token = create_access_token(user_id=user_id, username="a.test")

    claims = decode_access_token(token.access_token)
    assert claims["sub"] == str(user_id)
    assert claims["username"] == "a.test"
    assert claims["aud"] == "lumen-frontend"
    assert claims["iss"] == "lumen-api"
    assert claims["exp"] > claims["iat"]


def test_create_access_token_expires_in_the_configured_window():
    token = create_access_token(user_id=uuid.uuid4(), username="a.test")
    delta = token.expires_at - datetime.now(UTC)
    assert timedelta(minutes=10) < delta <= timedelta(minutes=20)


def test_decode_access_token_rejects_a_tampered_token():
    token = create_access_token(user_id=uuid.uuid4(), username="a.test")
    tampered = token.access_token[:-4] + "aaaa"
    with pytest.raises(jwt.PyJWTError):
        decode_access_token(tampered)


def test_decode_access_token_rejects_an_expired_token():
    token = create_access_token(
        user_id=uuid.uuid4(),
        username="a.test",
        expires_delta=timedelta(seconds=-10),
    )
    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(token.access_token)


def test_decode_access_token_rejects_a_token_signed_with_another_secret():
    token = jwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "aud": "lumen-frontend",
            "iss": "lumen-api",
            "exp": datetime.now(UTC) + timedelta(minutes=5),
        },
        "a-different-secret-with-enough-entropy-for-hs256",
        algorithm="HS256",
    )
    with pytest.raises(jwt.InvalidSignatureError):
        decode_access_token(token)


# ---------------------------------------------------------------------------
# Refresh tokens
# ---------------------------------------------------------------------------


def test_generate_refresh_token_returns_a_token_and_its_hash():
    token, token_hash = generate_refresh_token()
    assert token
    assert token_hash == hash_refresh_token(token)
    assert token not in token_hash


def test_refresh_tokens_are_unique():
    tokens = {generate_refresh_token()[0] for _ in range(50)}
    assert len(tokens) == 50


def test_hash_refresh_token_is_stable():
    token, token_hash = generate_refresh_token()
    assert hash_refresh_token(token) == token_hash
