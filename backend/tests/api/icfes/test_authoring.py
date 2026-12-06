"""Tests for the ICFES authoring endpoints.

The question bank and the answer keys are for the school admins only.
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
) -> tuple[uuid.UUID, uuid.UUID, uuid.UUID]:
    """A course subject the school's teacher is assigned to."""
    course_id, subject_id, course_subject_id = await seed_course_subject(
        session_factory, school_id=school.school_id
    )

    async with session_factory() as session:
        from app.db.models import TeacherAssignment

        session.add(
            TeacherAssignment(
                id=uuid.uuid4(),
                school_id=school.school_id,
                course_subject_id=course_subject_id,
                teacher_id=school.teacher_id,
            )
        )
        await session.commit()

    return course_id, subject_id, course_subject_id


async def test_the_admin_fills_the_question_bank(client, session_factory):
    school = await seed_school_with_members(session_factory)

    created = client.post(
        "/v1/icfes/questions",
        headers=_auth(school.admin_id),
        json={
            "area": "Matematicas",
            "grado": "11º",
            "difficulty": "Medio",
            "prompt": "Cuanto es 2+2?",
            "options": ["3", "4", "5", "6"],
            "points": 1,
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["options"] == ["3", "4", "5", "6"]


async def test_a_question_needs_exactly_four_options(client, session_factory):
    school = await seed_school_with_members(session_factory)

    response = client.post(
        "/v1/icfes/questions",
        headers=_auth(school.admin_id),
        json={
            "area": "Matematicas",
            "grado": "11º",
            "difficulty": "Medio",
            "prompt": "Cuanto es 2+2?",
            "options": ["3", "4"],
        },
    )
    assert response.status_code == 422


async def test_a_teacher_cannot_fill_the_question_bank(client, session_factory):
    """The bank is for the admins: the policy allowed only them."""
    school = await seed_school_with_members(session_factory)

    response = client.post(
        "/v1/icfes/questions",
        headers=_auth(school.teacher_id),
        json={
            "area": "Matematicas",
            "grado": "11º",
            "difficulty": "Medio",
            "prompt": "Pregunta",
            "options": ["a", "b", "c", "d"],
        },
    )
    assert response.status_code == 403


async def test_a_student_cannot_read_the_question_bank(client, session_factory):
    school = await seed_school_with_members(session_factory)

    response = client.get("/v1/icfes/questions", headers=_auth(school.student_id))
    assert response.status_code == 200
    # The policy restricted the bank to the admins and the teachers.
    # The list is empty for a student because they have no assignment.
    assert response.json() == []


async def test_a_student_cannot_read_the_icfes_answer_keys(client, session_factory):
    """The keys are what the scoring depends on."""
    school = await seed_school_with_members(session_factory)

    question = client.post(
        "/v1/icfes/questions",
        headers=_auth(school.admin_id),
        json={
            "area": "Matematicas",
            "grado": "11º",
            "difficulty": "Medio",
            "prompt": "Cuanto es 2+2?",
            "options": ["3", "4", "5", "6"],
        },
    )
    question_id = question.json()["id"]

    key = client.put(
        "/v1/icfes/answer-keys",
        headers=_auth(school.admin_id),
        json={"question_id": question_id, "correct_index": 1},
    )
    assert key.status_code == 201, key.text

    response = client.get("/v1/icfes/answer-keys", headers=_auth(school.student_id))
    assert response.status_code == 403


async def test_the_admin_reads_the_icfes_answer_keys(client, session_factory):
    school = await seed_school_with_members(session_factory)

    question = client.post(
        "/v1/icfes/questions",
        headers=_auth(school.admin_id),
        json={
            "area": "Matematicas",
            "grado": "11º",
            "difficulty": "Medio",
            "prompt": "Cuanto es 2+2?",
            "options": ["3", "4", "5", "6"],
        },
    )
    question_id = question.json()["id"]
    client.put(
        "/v1/icfes/answer-keys",
        headers=_auth(school.admin_id),
        json={"question_id": question_id, "correct_index": 1},
    )

    keys = client.get("/v1/icfes/answer-keys", headers=_auth(school.admin_id))
    assert keys.status_code == 200
    assert len(keys.json()) == 1
    assert keys.json()[0]["correct_index"] == 1


async def test_a_teacher_creates_a_simulation(client, session_factory):
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)

    question = client.post(
        "/v1/icfes/questions",
        headers=_auth(school.admin_id),
        json={
            "area": "Matematicas",
            "grado": "11º",
            "difficulty": "Medio",
            "prompt": "Cuanto es 2+2?",
            "options": ["3", "4", "5", "6"],
        },
    )
    question_id = question.json()["id"]

    created = client.post(
        "/v1/icfes/simulations",
        headers=_auth(school.teacher_id),
        json={
            "title": "Simulacro Saber 11",
            "course_subject_id": str(course_subject_id),
            "question_ids": [question_id],
            "is_published": True,
        },
    )
    assert created.status_code == 201, created.text

    listed = client.get("/v1/icfes/simulations", headers=_auth(school.teacher_id))
    assert listed.status_code == 200
    assert listed.json()[0]["question_count"] == 1


async def test_a_simulation_cannot_use_another_schools_question(client, session_factory):
    school_a = await seed_school_with_members(session_factory, prefix="AA")
    school_b = await seed_school_with_members(session_factory, prefix="BB")

    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school_a)

    question = client.post(
        "/v1/icfes/questions",
        headers=_auth(school_b.admin_id),
        json={
            "area": "Matematicas",
            "grado": "11º",
            "difficulty": "Medio",
            "prompt": "Pregunta de B",
            "options": ["3", "4", "5", "6"],
        },
    )
    question_id = question.json()["id"]

    response = client.post(
        "/v1/icfes/simulations",
        headers=_auth(school_a.teacher_id),
        json={
            "title": "Simulacro",
            "course_subject_id": str(course_subject_id),
            "question_ids": [question_id],
        },
    )
    assert response.status_code == 404, response.text


async def test_a_student_does_not_see_an_unpublished_simulation(client, session_factory):
    school = await seed_school_with_members(session_factory)
    _c, _s, course_subject_id = await _seed_with_teacher(session_factory, school)

    client.post(
        "/v1/icfes/simulations",
        headers=_auth(school.teacher_id),
        json={
            "title": "Borrador",
            "course_subject_id": str(course_subject_id),
            "is_published": False,
        },
    )

    listed = client.get("/v1/icfes/simulations", headers=_auth(school.student_id))
    assert listed.status_code == 200
    assert listed.json() == []
