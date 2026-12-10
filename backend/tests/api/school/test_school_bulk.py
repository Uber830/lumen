"""The bulk creation of the students of a grade.

The administrator of a school reports the students of a grade in a list:
the names of the people and the grade they belong to. The answer carries
the credentials of each one, because there is no email to send them to.

What is checked here:

- the students are created, enrolled in the grade, and their credentials
  come back in clear;
- the username comes from the name when the administrator does not write
  it, and two students of the same name are numbered;
- a row that fails does not stop the rest of the list;
- a course of another school is refused.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Course, School, StudentEnrollment, User

pytestmark = pytest.mark.usefixtures("cleanup_users")


async def _auth() -> dict[str, str]:
    from tests.conftest import mint_token

    return {"Authorization": f"Bearer {mint_token()}"}


@pytest.fixture
async def grade(engine, seeded_school):
    """A course of the school the caller administers."""
    course_id = uuid.uuid4()

    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        session.add(Course(id=course_id, school_id=seeded_school, name="7° A", grade_label="7°"))
        await session.commit()

    return course_id


async def _access_code(engine, school_id) -> str:
    """The code the members of the school type to sign in."""
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        return str(await session.scalar(select(School.access_code).where(School.id == school_id)))


def test_it_creates_the_students_of_the_grade(client, engine, grade, seeded_school):
    response = client.post(
        "/v1/school/students/bulk",
        headers=_auth_sync(),
        json={
            "course_id": str(grade),
            "students": [
                {"full_name": "Ana Test"},
                {"full_name": "Mateo Test"},
            ],
        },
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["course_id"] == str(grade)
    assert len(body["created"]) == 2
    assert body["failures"] == []

    # The username comes from the name and the PIN comes in clear: the
    # administrator prints it on the card of each student.
    assert body["created"][0]["username"] == "ana.test"
    assert body["created"][1]["username"] == "mateo.test"
    assert all(len(row["pin"]) >= 4 for row in body["created"])


def test_the_students_can_sign_in_with_their_credentials(client, engine, grade, seeded_school):
    response = client.post(
        "/v1/school/students/bulk",
        headers=_auth_sync(),
        json={"course_id": str(grade), "students": [{"full_name": "Ana Test"}]},
    )
    assert response.status_code == 201, response.text
    created = response.json()["created"][0]

    code = _run(_access_code(engine, seeded_school))
    sign_in = client.post(
        "/v1/auth/login",
        json={"username": created["username"], "code": code, "pin": created["pin"]},
    )
    assert sign_in.status_code == 200, sign_in.text


def test_two_students_of_the_same_name_are_numbered(client, grade):
    response = client.post(
        "/v1/school/students/bulk",
        headers=_auth_sync(),
        json={
            "course_id": str(grade),
            "students": [
                {"full_name": "Ana Test"},
                {"full_name": "Ana Test"},
            ],
        },
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert [row["username"] for row in body["created"]] == ["ana.test", "ana.test2"]
    assert body["failures"] == []


def test_a_taken_username_fails_that_row_only(client, engine, grade):
    _run(_add_user(engine, "ana.test"))

    response = client.post(
        "/v1/school/students/bulk",
        headers=_auth_sync(),
        json={
            "course_id": str(grade),
            "students": [
                {"full_name": "Ana Test", "username": "ana.test"},
                {"full_name": "Mateo Test"},
            ],
        },
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert len(body["created"]) == 1
    assert body["created"][0]["username"] == "mateo.test"
    assert len(body["failures"]) == 1
    assert body["failures"][0]["index"] == 0
    assert "ana.test" in body["failures"][0]["error"]


def test_a_course_of_another_school_is_refused(client, engine, seeded_school):
    other_school = uuid.uuid4()
    other_course = uuid.uuid4()
    _run(_add_other_school(engine, other_school, other_course))

    response = client.post(
        "/v1/school/students/bulk",
        headers=_auth_sync(),
        json={"course_id": str(other_course), "students": [{"full_name": "Ana Test"}]},
    )

    assert response.status_code == 404, response.text


def test_the_students_of_the_grade_are_in_the_roster(client, engine, grade):
    client.post(
        "/v1/school/students/bulk",
        headers=_auth_sync(),
        json={"course_id": str(grade), "students": [{"full_name": "Ana Test"}]},
    )

    response = client.get("/v1/school/students", headers=_auth_sync())

    assert response.status_code == 200, response.text
    names = [row["full_name"] for row in response.json()["items"]]
    assert "Ana Test" in names


def test_the_students_are_enrolled_in_the_grade(client, engine, grade):
    client.post(
        "/v1/school/students/bulk",
        headers=_auth_sync(),
        json={
            "course_id": str(grade),
            "students": [{"full_name": "Ana Test"}, {"full_name": "Mateo Test"}],
        },
    )

    count = _run(_enrolled_count(engine, grade))
    assert count == 2


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _auth_sync() -> dict[str, str]:
    from tests.conftest import mint_token

    return {"Authorization": f"Bearer {mint_token()}"}


def _run(work):
    """Run an async callable from a sync test."""
    import asyncio

    return asyncio.run(work)


async def _access_code(engine, school_id) -> str:
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        return str(await session.scalar(select(School.access_code).where(School.id == school_id)))


async def _add_user(engine, username: str) -> None:
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        session.add(
            User(
                id=uuid.uuid4(),
                username=username,
                pin_hash="hash",
                full_name="Otra Ana",
                email_verified=True,
            )
        )
        await session.commit()


async def _add_other_school(engine, school_id, course_id) -> None:
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        session.add(
            School(
                id=school_id,
                name="Otro colegio",
                short_code=f"O{school_id.hex[:6].upper()}",
                access_code=f"{uuid.uuid4().int % 900000 + 100000:06d}",
                status="active",
            )
        )
        # The school first: the course points at it.
        await session.commit()
        session.add(Course(id=course_id, school_id=school_id, name="9° A", grade_label="9°"))
        await session.commit()


async def _enrolled_count(engine, course_id) -> int:
    async with AsyncSession(bind=engine, expire_on_commit=False) as session:
        return int(
            await session.scalar(
                select(func.count())
                .select_from(StudentEnrollment)
                .where(StudentEnrollment.course_id == course_id)
            )
        )
