"""The bulk creation of the students of a grade.

The school reports its students in a list: the grade they belong to and
the names of the people. Each row is independent: a name that is already
taken does not stop the rest of the list.

The credentials travel in the answer: the administrator prints the card of
each student and hands it over. The database keeps only the hash of the PIN.
"""

from __future__ import annotations

import logging
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.academics.operations import create_student_enrollment
from app.auth.operations import (
    generate_pin,
    is_valid_username,
    unique_username,
    username_from_name,
)
from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.db.enums import EnrollmentStatus, SchoolRole
from app.db.models import Course
from app.school.schemas import (
    BulkStudentCreated,
    BulkStudentFailure,
    BulkStudentIn,
    BulkStudentsResponse,
)
from app.users.operations import create_invited_user, find_user_by_username

logger = logging.getLogger("lumen.school.bulk")

# How many students share one commit. The rows of a grade fit in one
# commit most of the time; the bigger ones are cut.
_BULK_BATCH_SIZE = 100


async def create_students_of_grade(
    session: AsyncSession,
    *,
    school_id: uuid.UUID,
    course_id: uuid.UUID,
    rows: list[BulkStudentIn],
) -> BulkStudentsResponse:
    """Create the students of one grade and answer with their credentials.

    Every row runs in its own SAVEPOINT, so a row that fails leaves
    nothing behind and the rest of the list still goes in. The failures
    are reported one by one, with the reason the administrator can read.
    """
    course = await session.get(Course, course_id)
    if course is None or course.school_id != school_id:
        raise NotFoundError("The course does not belong to the school.")

    created: list[BulkStudentCreated] = []
    failures: list[BulkStudentFailure] = []

    for start in range(0, len(rows), _BULK_BATCH_SIZE):
        batch = rows[start : start + _BULK_BATCH_SIZE]
        for offset, row in enumerate(batch):
            index = start + offset
            try:
                # A row that fails after the user was inserted has to
                # leave nothing behind: otherwise the answer reports a
                # failure the database contradicts.
                async with session.begin_nested():
                    created_row = await _create_one_student(session, school_id, course_id, row)
            except (ConflictError, NotFoundError, ValidationError) as error:
                failures.append(
                    BulkStudentFailure(
                        index=index,
                        full_name=row.full_name,
                        username=row.username,
                        error=error.detail,
                    )
                )
            except Exception:
                # The text of a database error carries table and column
                # names: the cause goes to the log, the administrator gets
                # a message.
                logger.exception("A student could not be created")
                failures.append(
                    BulkStudentFailure(
                        index=index,
                        full_name=row.full_name,
                        username=row.username,
                        error="No se pudo crear el estudiante.",
                    )
                )
            else:
                created.append(created_row)

    await session.commit()

    return BulkStudentsResponse(course_id=course_id, created=created, failures=failures)


async def _create_one_student(
    session: AsyncSession,
    school_id: uuid.UUID,
    course_id: uuid.UUID,
    row: BulkStudentIn,
) -> BulkStudentCreated:
    """One student: the account, the membership and the enrolment."""
    if row.username:
        # The administrator chose the username: if it is taken, the row
        # fails instead of changing behind its back.
        if not is_valid_username(row.username):
            raise ValidationError(
                "The username can only have lower-case letters, digits, dots, "
                "hyphens and underscores."
            )
        if await find_user_by_username(session, row.username) is not None:
            raise ConflictError(f"There is already an account with the username '{row.username}'.")
        username = row.username
    else:
        # The username comes from the name: two students of the same name
        # are numbered, because both of them have to sign in.
        username = await unique_username(session, username_from_name(row.full_name) or "estudiante")

    pin = generate_pin()

    user, membership = await create_invited_user(
        session,
        username=username,
        full_name=row.full_name,
        role=SchoolRole.STUDENT,
        school_id=school_id,
        is_primary=True,
        pin=pin,
        email=row.email,
    )

    await create_student_enrollment(
        session,
        school_id=school_id,
        course_id=course_id,
        student_id=user.id,
        status=EnrollmentStatus.ACTIVE,
    )

    return BulkStudentCreated(
        user_id=user.id,
        membership_id=membership.id,
        full_name=row.full_name,
        username=username,
        pin=pin,
    )


__all__ = ["create_students_of_grade"]
