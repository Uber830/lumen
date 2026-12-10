"""PIN hashing.

Lumen stores the access PIN as an Argon2id hash. Argon2 is the current
recommendation for secret storage: it is memory-hard, so a stolen hash
database is expensive to attack with GPUs.

The parameters live in `Settings` so they can be tuned without a code
change. The defaults (t=3, m=64MiB, p=4) are a sensible balance for
an interactive login on modest hardware: roughly 50-80 ms per hash on
a modern server core.

Never log or return a hash. The helpers here are the only place that
touches the PIN.
"""

from __future__ import annotations

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.config import Settings, get_settings

# Errors that mean "this PIN does not match". They are grouped so
# callers can treat them uniformly without importing argon2.
PIN_MISMATCH_ERRORS = (VerifyMismatchError, VerificationError, InvalidHashError)


def _hasher(settings: Settings | None = None) -> PasswordHasher:
    """Build a PasswordHasher from the configured parameters."""
    cfg = settings or get_settings()
    return PasswordHasher(
        time_cost=cfg.argon2_time_cost,
        memory_cost=cfg.argon2_memory_cost,
        parallelism=cfg.argon2_parallelism,
    )


def hash_pin(pin: str, settings: Settings | None = None) -> str:
    """Hash a plaintext PIN with Argon2id.

    Returns the encoded hash, which already embeds the algorithm,
    parameters and salt. Store it verbatim.
    """
    if not pin:
        raise ValueError("pin must not be empty")
    return _hasher(settings).hash(pin)


def verify_pin(pin: str, pin_hash: str, settings: Settings | None = None) -> bool:
    """Check a plaintext PIN against a stored hash.

    Returns False on mismatch, on a malformed hash, and on any other
    verification error. It never raises for bad input: a caller that
    gets False should treat the credentials as invalid.

    An empty hash means the account has no PIN yet, so there is nothing
    to compare: the answer is False. Callers that must not leak the
    existence of the account hash a dummy value first.
    """
    if not pin_hash:
        return False
    try:
        return _hasher(settings).verify(pin_hash, pin)
    except PIN_MISMATCH_ERRORS:
        return False


def needs_rehash(pin_hash: str, settings: Settings | None = None) -> bool:
    """Return True when a stored hash should be upgraded.

    True when the hash was made with older/weaker parameters than the
    ones currently configured, so the next successful sign-in replaces
    it with the current ones.
    """
    try:
        return _hasher(settings).check_needs_rehash(pin_hash)
    except InvalidHashError:
        # An unreadable hash can never be validated, so treat it as
        # needing replacement.
        return True


__all__ = ["PIN_MISMATCH_ERRORS", "hash_pin", "needs_rehash", "verify_pin"]
