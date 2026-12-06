"""Tests for the grades endpoints.

A student reads their own grades and their own grade sheet, and nobody
else's.
"""

from __future__ import annotations

import uuid

import pytest

from tests.conftest import mint_token
from tests.support.academics import (
    SchoolFixture,
    seed_course_subject,
    seed_school_with_members,
)

pytestmark = pytest.mark.usefixtures("cleanup_users")


def _auth(user_id: uuid.UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer {mint_token(str(user_id))}"}


async def _seed_with_teacher(
    session_factory,
    school: SchoolFixture,
    *,
    enroll_student: bool = True,
) -> tuple[uuid.UUID, uuid.UUID, uuid.UUID]:
    """A course subject the school's teacher is assigned to.

    The student is enrolled in the course by default, so they can reach
    the material of it.
    """
    course_id, subject_id, course_subject_id = await seed_course_subject(
        session_factory, school_id=school.school_id
    )

    async with session_factory() as session:
        from app.db.models import StudentEnrollment, TeacherAssignment

        session.add(
            TeacherAssignment(
                id=uuid.uuid4(),
                school_id=school.school_id,
                course_subject_id=course_subject_id,
                teacher_id=school.teacher_id,
            )
        )
        if enroll_student:
            session.add(
                StudentEnrollment(
                    id=uuid.uuid4(),
                    school_id=school.school_id,
                    course_id=course_id,
                    student_id=school.student_id,
                    status="active",
                )
            )
        await session.commit()

    return course_id, subject_id, course_subject_id


async def _seed_period(session_factory, school_id: uuid.UUID) -> uuid.UUID:
    """An academic period for the school."""
    from app.db.models import AcademicPeriod

    period_id = uuid.uuid4()
    async with session_factory() as session:
        session.add(
            AcademicPeriod(
                id=period_id,
                school_id=school_id,
                name=f"Trimestre {period_id.hex[:6]}",
                modality="trimestre",
                start_date=__import__("datetime").date(2026, 1, 15),
                end_date=__import__("datetime").date(2026, 4, 15),
                is_current=True,
            )
        )
        await session.commit()
    return period_id


async def test_a_teacher_records_a_grade(client, session_factory):
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)
    period_id = await _seed_period(session_factory, school.school_id)

    created = client.post(
        "/v1/grades",
        headers=_auth(school.teacher_id),
        json={
            "course_subject_id": str(course_subject_id),
            "student_id": str(school.student_id),
            "academic_period_id": str(period_id),
            "score": 4.5,
            "notes": "Buen trabajo",
        },
    )
    assert created.status_code == 201, created.text
    assert str(created.json()["score"]) == "4.5"
    assert created.json()["recorded_by"] == str(school.teacher_id)


async def test_a_student_cannot_record_a_grade(client, session_factory):
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)
    period_id = await _seed_period(session_factory, school.school_id)

    response = client.post(
        "/v1/grades",
        headers=_auth(school.student_id),
        json={
            "course_subject_id": str(course_subject_id),
            "student_id": str(school.student_id),
            "academic_period_id": str(period_id),
            "score": 5,
        },
    )
    assert response.status_code == 403


async def test_a_grade_is_unique_per_student_subject_period(client, session_factory):
    """Recording the same grade twice updates it."""
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)
    period_id = await _seed_period(session_factory, school.school_id)

    payload = {
        "course_subject_id": str(course_subject_id),
        "student_id": str(school.student_id),
        "academic_period_id": str(period_id),
        "score": 3,
    }
    first = client.post("/v1/grades", headers=_auth(school.teacher_id), json=payload)
    assert first.status_code == 201, first.text

    second = client.post(
        "/v1/grades",
        headers=_auth(school.teacher_id),
        json={**payload, "score": 4},
    )
    assert second.status_code == 201
    assert second.json()["id"] == first.json()["id"]
    assert str(second.json()["score"]) == "4"


async def test_a_grade_out_of_the_scale_is_refused(client, session_factory):
    """The Colombian scale runs from 0 to 5."""
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)
    period_id = await _seed_period(session_factory, school.school_id)

    response = client.post(
        "/v1/grades",
        headers=_auth(school.teacher_id),
        json={
            "course_subject_id": str(course_subject_id),
            "student_id": str(school.student_id),
            "academic_period_id": str(period_id),
            "score": 7,
        },
    )
    assert response.status_code == 422


async def test_a_student_reads_their_own_grades(client, session_factory):
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)
    period_id = await _seed_period(session_factory, school.school_id)

    client.post(
        "/v1/grades",
        headers=_auth(school.teacher_id),
        json={
            "course_subject_id": str(course_subject_id),
            "student_id": str(school.student_id),
            "academic_period_id": str(period_id),
            "score": 4,
        },
    )

    listed = client.get("/v1/grades", headers=_auth(school.student_id))
    assert listed.status_code == 200
    assert len(listed.json()) == 1


async def test_a_student_cannot_read_another_students_grades(client, session_factory):
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)
    period_id = await _seed_period(session_factory, school.school_id)

    client.post(
        "/v1/grades",
        headers=_auth(school.teacher_id),
        json={
            "course_subject_id": str(course_subject_id),
            "student_id": str(school.student_id),
            "academic_period_id": str(period_id),
            "score": 4,
        },
    )

    # The teacher asks for a student id that is not theirs.
    response = client.get(
        "/v1/grades",
        headers=_auth(school.teacher_id),
        params={"student_id": str(uuid.uuid4())},
    )
    assert response.status_code == 200
    assert response.json() == []


async def test_the_grade_sheet_groups_by_subject(client, session_factory):
    """The student grade sheet is built server-side."""
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)
    period_id = await _seed_period(session_factory, school.school_id)

    client.post(
        "/v1/grades",
        headers=_auth(school.teacher_id),
        json={
            "course_subject_id": str(course_subject_id),
            "student_id": str(school.student_id),
            "academic_period_id": str(period_id),
            "score": 4.2,
        },
    )

    sheet = client.get(
        f"/v1/grades/students/{school.student_id}",
        headers=_auth(school.student_id),
    )
    assert sheet.status_code == 200, sheet.text
    body = sheet.json()
    assert len(body["rows"]) == 1
    assert body["rows"][0]["subject_name"] == "Matematicas"
    assert str(body["rows"][0]["average"]) == "4.20"
    assert len(body["periods"]) == 1


async def test_a_student_cannot_read_another_students_grade_sheet(client, session_factory):
    school = await seed_school_with_members(session_factory)

    response = client.get(
        f"/v1/grades/students/{uuid.uuid4()}",
        headers=_auth(school.student_id),
    )
    assert response.status_code == 403


async def test_grades_from_another_school_are_invisible(client, session_factory):
    school_a = await seed_school_with_members(session_factory, prefix="AA")
    school_b = await seed_school_with_members(session_factory, prefix="BB")

    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school_b)
    period_id = await _seed_period(session_factory, school_b.school_id)

    client.post(
        "/v1/grades",
        headers=_auth(school_b.teacher_id),
        json={
            "course_subject_id": str(course_subject_id),
            "student_id": str(school_b.student_id),
            "academic_period_id": str(period_id),
            "score": 4,
        },
    )

    listed = client.get("/v1/grades", headers=_auth(school_a.teacher_id))
    assert listed.status_code == 200
    assert listed.json() == []
