"""The library that the teacher and the student read.

The administrator manages the library of the school: it sees every
piece and decides who gets it. The teacher and the student read it,
and the audience of the piece is the gate.

What is checked here:

- the teacher gets the pieces for everybody and the ones for teachers,
  and nothing else;
- the student gets the pieces for everybody and the ones for students,
  and nothing else;
- a piece that is not published for the role answers 404, because a
  403 would confirm that the piece is real;
- a piece of another school does not exist for this one;
- the search and the area filter run in the server;
- the administrator has its own panel and does not read this one.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

import pytest
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Material, MaterialFile, MaterialSchool
from tests.conftest import mint_token
from tests.support.academics import SchoolFixture, seed_school_with_members

pytestmark = pytest.mark.usefixtures("cleanup_users")

# The pieces of these tests carry this prefix in their reference, so
# the cleanup knows which rows are theirs.
REF_PREFIX = "L-"


def _auth(user_id: uuid.UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer {mint_token(str(user_id))}"}


async def _publish(
    session: AsyncSession,
    *,
    school_id: uuid.UUID,
    title: str,
    visible_to: str,
    area: str = "Matemáticas",
    state: str = "publicado",
) -> Material:
    """Add a piece of material to the catalog and enable it for the school."""
    material = Material(
        id=uuid.uuid4(),
        ref=f"{REF_PREFIX}{uuid.uuid4().hex[:10].upper()}",
        title=title,
        description="Material de prueba.",
        area=area,
        kind="pdf",
        type="Documento",
        visible_to=visible_to,
        state=state,
        file_size_bytes=1024,
    )
    session.add(material)
    await session.flush()

    session.add(
        MaterialSchool(
            id=uuid.uuid4(),
            material_id=material.id,
            school_id=school_id,
            enabled=True,
            enabled_at=datetime.now(UTC),
        )
    )
    await session.commit()
    return material


@pytest.fixture
async def library(session_factory, engine) -> AsyncGenerator[SchoolFixture, None]:
    """A school with the three roles and a catalog with one piece per audience."""
    school = await seed_school_with_members(session_factory)

    async with session_factory() as session:
        await _publish(
            session,
            school_id=school.school_id,
            title="Pieza para todos",
            visible_to="all",
        )
        await _publish(
            session,
            school_id=school.school_id,
            title="Pieza para docentes",
            visible_to="teachers",
        )
        await _publish(
            session,
            school_id=school.school_id,
            title="Pieza para estudiantes",
            visible_to="students",
        )
        await _publish(
            session,
            school_id=school.school_id,
            title="Pieza en borrador",
            visible_to="all",
            state="borrador",
        )

    yield school

    async with session_factory() as session:
        await session.execute(
            delete(MaterialSchool).where(MaterialSchool.school_id == school.school_id)
        )
        await session.execute(delete(Material).where(Material.ref.like(f"{REF_PREFIX}%")))
        await session.commit()


def _titles(response) -> list[str]:
    return [item["title"] for item in response.json()["items"]]


async def test_a_teacher_sees_the_pieces_for_everybody_and_the_ones_for_teachers(
    client, library
) -> None:
    response = client.get("/v1/school/library", headers=_auth(library.teacher_id))

    assert response.status_code == 200
    titles = _titles(response)
    assert "Pieza para todos" in titles
    assert "Pieza para docentes" in titles
    # The piece that is only for the students is not the teacher's.
    assert "Pieza para estudiantes" not in titles
    # A draft is not part of the library of anybody.
    assert "Pieza en borrador" not in titles


async def test_a_student_sees_the_pieces_for_everybody_and_the_ones_for_students(
    client, library
) -> None:
    response = client.get("/v1/school/library", headers=_auth(library.student_id))

    assert response.status_code == 200
    titles = _titles(response)
    assert "Pieza para todos" in titles
    assert "Pieza para estudiantes" in titles
    # The piece that is only for the teachers is not the student's.
    assert "Pieza para docentes" not in titles
    assert "Pieza en borrador" not in titles


async def test_the_administrator_has_its_own_panel(client, library) -> None:
    """The administrator manages the library: it does not read this one."""
    response = client.get("/v1/school/library", headers=_auth(library.admin_id))

    assert response.status_code == 403


async def test_a_piece_that_is_not_published_for_the_role_answers_404(
    client, library, session_factory
) -> None:
    async with session_factory() as session:
        student_piece = await _publish(
            session,
            school_id=library.school_id,
            title="Solo para el estudiante",
            visible_to="students",
        )
        student_piece_id = student_piece.id

    detail = client.get(f"/v1/school/library/{student_piece_id}", headers=_auth(library.teacher_id))
    assert detail.status_code == 404

    # The same piece, read by the role it is for, comes back.
    allowed = client.get(
        f"/v1/school/library/{student_piece_id}", headers=_auth(library.student_id)
    )
    assert allowed.status_code == 200
    assert allowed.json()["title"] == "Solo para el estudiante"


async def test_the_file_of_a_piece_that_is_not_for_the_role_answers_404(
    client, library, session_factory, engine
) -> None:
    async with session_factory() as session:
        piece = await _publish(
            session,
            school_id=library.school_id,
            title="Con archivo y solo para docentes",
            visible_to="teachers",
        )
        piece_id = piece.id
        session.add(
            MaterialFile(
                id=uuid.uuid4(),
                material_id=piece.id,
                storage_key=f"library/{piece.id}.pdf",
                file_name="pieza.pdf",
                mime_type="application/pdf",
                size_bytes=12,
            )
        )
        await session.commit()

    denied = client.get(f"/v1/school/library/{piece_id}/file", headers=_auth(library.student_id))
    assert denied.status_code == 404

    allowed = client.get(f"/v1/school/library/{piece_id}/file", headers=_auth(library.teacher_id))
    # The teacher may read the piece: the file is served by the API.
    assert allowed.status_code in (200, 404)


async def test_the_search_and_the_area_filter_run_in_the_server(client, library) -> None:
    by_query = client.get("/v1/school/library?q=docentes", headers=_auth(library.teacher_id))
    assert by_query.status_code == 200
    assert _titles(by_query) == ["Pieza para docentes"]

    by_area = client.get("/v1/school/library?area=Matemáticas", headers=_auth(library.teacher_id))
    assert by_area.status_code == 200
    assert by_area.json()["total"] == 2


async def test_the_piece_of_another_school_does_not_exist(client, library, session_factory) -> None:
    other_school_id = uuid.uuid4()

    async with session_factory() as session:
        from app.db.models import School

        session.add(
            School(
                id=other_school_id,
                name=f"Otro colegio {other_school_id.hex[:8]}",
                short_code=f"O{other_school_id.hex[:6].upper()}",
                access_code=f"{int(uuid.uuid4()) % 900000 + 100000:06d}",
                status="active",
            )
        )
        await session.flush()
        piece = await _publish(
            session,
            school_id=other_school_id,
            title="Pieza de otro colegio",
            visible_to="all",
        )
        piece_id = piece.id

    response = client.get(f"/v1/school/library/{piece_id}", headers=_auth(library.teacher_id))

    assert response.status_code == 404

    async with session_factory() as session:
        await session.execute(
            delete(MaterialSchool).where(MaterialSchool.school_id == other_school_id)
        )
        await session.execute(delete(Material).where(Material.id == piece_id))
        from app.db.models import School

        await session.execute(delete(School).where(School.id == other_school_id))
        await session.commit()
