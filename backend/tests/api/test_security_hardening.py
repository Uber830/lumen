"""Tests for the hardening applied to the door of the app.

Every test pins one decision of the audit, so a later change that undoes
it fails loudly.
"""

from __future__ import annotations

import io
import uuid
from datetime import UTC, datetime

import pytest

from app.core.errors import PayloadTooLargeError
from app.core.uploads import read_upload
from app.db.enums import SchoolRole
from app.db.models import SchoolMembership, User
from tests.conftest import mint_token
from tests.support.academics import seed_school_with_members

pytestmark = pytest.mark.usefixtures("cleanup_users")


def _auth(user_id: uuid.UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer {mint_token(str(user_id))}"}


@pytest.fixture
def store(tmp_path, monkeypatch):
    """The file store of the app, pointed at a temporary directory."""
    from app.config import get_settings
    from app.core import storage

    monkeypatch.setenv("UPLOADS_DIR", str(tmp_path))
    get_settings.cache_clear()
    try:
        yield storage
    finally:
        get_settings.cache_clear()


async def _add_student(session_factory, school_id: uuid.UUID) -> uuid.UUID:
    """A second student of the school, committed."""
    student_id = uuid.uuid4()
    async with session_factory() as session:
        session.add(
            User(
                id=student_id,
                username=f"mate-{student_id.hex[:8]}.test",
                pin_hash="",
                full_name="Companero",
            )
        )
        await session.flush()
        session.add(
            SchoolMembership(
                id=uuid.uuid4(),
                school_id=school_id,
                user_id=student_id,
                role=SchoolRole.STUDENT,
                is_primary=True,
                joined_at=datetime.now(UTC),
            )
        )
        await session.commit()
    return student_id


# ---------------------------------------------------------------------------
# The door of the files
# ---------------------------------------------------------------------------


async def test_a_parent_segment_cannot_reach_the_folder_of_another_school(
    client, session_factory, store
):
    """`..` in the path is refused, whatever the caller belongs to.

    The check reads the school from the path as asked, the file from the
    path as it resolves: a `..` segment makes the two disagree.
    """
    mine = await seed_school_with_members(session_factory, prefix="SE")
    theirs = await seed_school_with_members(session_factory, prefix="OT")
    relative = f"class-content/{theirs.school_id}/{uuid.uuid4()}/guide.pdf"
    store.write_file(relative, b"la guia del otro colegio")

    response = client.get(
        f"/v1/files/class-content/{mine.school_id}/%2e%2e/%2e%2e/{theirs.school_id}/"
        f"{relative.split('/')[-2]}/guide.pdf",
        headers=_auth(mine.student_id),
    )

    assert response.status_code == 404
    assert b"la guia del otro colegio" not in response.content


async def test_a_file_of_another_school_is_not_served(client, session_factory, store):
    """A member of one school reads nothing of the next one."""
    mine = await seed_school_with_members(session_factory, prefix="SE")
    theirs = await seed_school_with_members(session_factory, prefix="OT")
    relative = f"class-content/{theirs.school_id}/{uuid.uuid4()}/guide.pdf"
    store.write_file(relative, b"la guia del otro colegio")

    refused = client.get(f"/v1/files/{relative}", headers=_auth(mine.student_id))
    allowed = client.get(f"/v1/files/{relative}", headers=_auth(theirs.student_id))

    # A 404, not a 403: the endpoint must not reveal which school ids exist.
    assert refused.status_code == 404
    assert allowed.status_code == 200
    assert allowed.content == b"la guia del otro colegio"


async def test_a_private_file_needs_a_session(client, session_factory, store):
    """Without a session the private buckets are closed."""
    school = await seed_school_with_members(session_factory, prefix="SE")
    relative = f"class-content/{school.school_id}/{uuid.uuid4()}/guide.pdf"
    store.write_file(relative, b"la guia")

    response = client.get(f"/v1/files/{relative}")

    assert response.status_code == 401


async def test_a_path_that_names_no_school_is_refused(client, session_factory, store):
    """The check fails closed: a path with no school in it is not served."""
    school = await seed_school_with_members(session_factory, prefix="SE")
    store.write_file("class-content/guide.pdf", b"sin colegio")

    response = client.get("/v1/files/class-content/guide.pdf", headers=_auth(school.student_id))

    assert response.status_code == 404


async def test_a_delivery_is_read_by_its_owner_and_the_teachers(client, session_factory, store):
    """A classmate reads nothing of the delivery of another student."""
    school = await seed_school_with_members(session_factory, prefix="SE")
    classmate_id = await _add_student(session_factory, school.school_id)
    task_id = uuid.uuid4()
    relative = f"task-submissions/{school.school_id}/{task_id}/{school.student_id}/entrega.pdf"
    store.write_file(relative, b"mi entrega")

    owner = client.get(f"/v1/files/{relative}", headers=_auth(school.student_id))
    teacher = client.get(f"/v1/files/{relative}", headers=_auth(school.teacher_id))
    classmate = client.get(f"/v1/files/{relative}", headers=_auth(classmate_id))

    assert owner.status_code == 200
    assert owner.content == b"mi entrega"
    assert teacher.status_code == 200
    assert classmate.status_code == 404


async def test_a_shield_in_svg_is_served_sandboxed(client, session_factory, store):
    """An SVG is a document: opened on its own it would run its script."""
    school = await seed_school_with_members(session_factory, prefix="SE")
    relative = f"school-logos/{school.school_id}/logo.svg"
    store.write_file(relative, b"<svg><script>alert(1)</script></svg>")

    response = client.get(f"/v1/files/{relative}")

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/svg+xml"
    assert "sandbox" in response.headers["content-security-policy"]
    assert response.headers["x-content-type-options"] == "nosniff"


async def test_a_private_file_is_not_stored_by_a_shared_cache(client, session_factory, store):
    """A proxy on the way must not keep a file of one school for another."""
    school = await seed_school_with_members(session_factory, prefix="SE")
    relative = f"class-content/{school.school_id}/{uuid.uuid4()}/guide.pdf"
    store.write_file(relative, b"la guia")

    response = client.get(f"/v1/files/{relative}", headers=_auth(school.student_id))

    assert response.status_code == 200
    assert response.headers["cache-control"].startswith("private")


# ---------------------------------------------------------------------------
# The uploads
# ---------------------------------------------------------------------------


async def test_an_upload_over_the_limit_is_refused_while_it_is_read():
    """The limit is enforced in chunks, not after the whole body is held."""
    from fastapi import UploadFile

    upload = UploadFile(file=io.BytesIO(b"x" * 64), filename="big.pdf")

    with pytest.raises(PayloadTooLargeError):
        await read_upload(upload, max_bytes=8, detail="The file is too large.")


async def test_an_upload_under_the_limit_is_returned_whole():
    from fastapi import UploadFile

    upload = UploadFile(file=io.BytesIO(b"hola"), filename="small.pdf")

    assert await read_upload(upload, max_bytes=8, detail="The file is too large.") == b"hola"


# ---------------------------------------------------------------------------
# The cookies of the session
# ---------------------------------------------------------------------------


def test_the_cookies_are_secure_and_scoped_outside_development(monkeypatch):
    """Staging is served over HTTPS, so the cookies say so."""
    from fastapi import Response

    from app.auth.cookies import REFRESH_COOKIE_PATH, set_auth_cookies
    from app.config import get_settings

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("COOKIE_DOMAIN", "lumen.edu.co")
    get_settings.cache_clear()
    try:
        response = Response()
        set_auth_cookies(response, access_token="a", refresh_token="r")
    finally:
        get_settings.cache_clear()

    cookies = response.headers.getlist("set-cookie")
    access = next(cookie for cookie in cookies if cookie.startswith("lumen_access="))
    refresh = next(cookie for cookie in cookies if cookie.startswith("lumen_refresh="))

    assert "Secure" in access
    assert "HttpOnly" in access
    assert "Secure" in refresh
    # The refresh token only travels to the endpoints that exchange it.
    assert f"Path={REFRESH_COOKIE_PATH}" in refresh
    assert "Domain=lumen.edu.co" in refresh


def test_clearing_the_cookies_carries_the_same_attributes(monkeypatch):
    """A deletion with another domain or path leaves the session alive."""
    from fastapi import Response

    from app.auth.cookies import REFRESH_COOKIE_PATH, clear_auth_cookies
    from app.config import get_settings

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("COOKIE_DOMAIN", "lumen.edu.co")
    get_settings.cache_clear()
    try:
        response = Response()
        clear_auth_cookies(response)
    finally:
        get_settings.cache_clear()

    cookies = response.headers.getlist("set-cookie")
    refresh = next(cookie for cookie in cookies if cookie.startswith("lumen_refresh="))

    assert "Max-Age=0" in refresh
    assert f"Path={REFRESH_COOKIE_PATH}" in refresh
    assert "Domain=lumen.edu.co" in refresh
    assert "Secure" in refresh


def test_logout_revokes_the_token_the_cookie_carries(make_user, client):
    """The browser cannot read the cookie, so it posts an empty body."""
    account = make_user(
        username=f"logout-{uuid.uuid4().hex[:8]}.test",
        pin="a good pin",
        full_name="Logout",
    )
    login = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": account.pin,
        },
    )
    assert login.status_code == 200, login.text
    refresh_token = login.cookies["lumen_refresh"]

    logout = client.post("/v1/auth/logout", json={})
    assert logout.status_code == 200

    # The copy of the token taken before logging out is dead.
    replay = client.post("/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert replay.status_code == 401


# ---------------------------------------------------------------------------
# The rate limit and the headers
# ---------------------------------------------------------------------------


def test_a_forged_forwarded_header_does_not_reset_the_rate_limit(make_user, client):
    """The address of the rate limit is the one of the connection."""
    account = make_user(
        username=f"forwarded-{uuid.uuid4().hex[:8]}.test",
        pin="a good pin",
        full_name="Forwarded",
    )

    for attempt in range(5):
        response = client.post(
            "/v1/auth/login",
            json={
                "username": account.username,
                "code": account.access_code,
                "pin": "wrong pin",
            },
            headers={"X-Forwarded-For": f"10.0.0.{attempt}"},
        )
        assert response.status_code == 401

    blocked = client.post(
        "/v1/auth/login",
        json={
            "username": account.username,
            "code": account.access_code,
            "pin": "wrong pin",
        },
        headers={"X-Forwarded-For": "10.0.0.99"},
    )

    assert blocked.status_code == 429
    assert blocked.json()["code"] == "rate_limited"


def test_every_response_carries_the_security_headers(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "default-src 'none'" in response.headers["content-security-policy"]
