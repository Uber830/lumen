"""Tasks router: the assignments and their submissions.

Tasks are read by a school admin, the assigned teacher or an enrolled
student, and written by the assigned teacher. Submissions are read by
the admin, that teacher or their author; a student writes their own and
the teacher grades them.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Response, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.access import (
    can_delete_course_subject,
    can_read_course_subject,
    can_write_course_subject,
)
from app.core.context import RequestContext
from app.core.errors import ForbiddenError, ValidationError
from app.db.enums import SchoolRole, TaskSubmissionStatus
from app.db.models import Task
from app.db.session import get_db
from app.deps import get_context
from app.tasks import operations
from app.tasks.schemas import (
    SubmissionCreate,
    SubmissionOut,
    SubmissionUpdate,
    TaskCreate,
    TaskOut,
    TaskSummary,
    TaskUpdate,
)

router = APIRouter(prefix="/v1/tasks", tags=["tasks"])


def _changes(body: BaseModel) -> dict[str, object]:
    """The fields of a partial update that were actually sent."""
    return body.model_dump(exclude_unset=True)


# ---------------------------------------------------------------------------
# Tasks
# ---------------------------------------------------------------------------


@router.get("", response_model=list[TaskSummary])
async def list_tasks(
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    course_subject_id: Annotated[uuid.UUID | None, Query()] = None,
) -> list[TaskSummary]:
    """List the tasks the caller may read, with their submission counts."""
    school_id = context.require_any_membership().school_id

    tasks = await operations.list_tasks(
        session,
        context=context,
        school_id=school_id,
        course_subject_id=course_subject_id,
    )

    counts = await operations.task_submission_counts(
        session, school_id=school_id, task_ids=[task.id for task in tasks]
    )

    labels = await _course_subject_labels(session, school_id, tasks)

    summaries: list[TaskSummary] = []
    for task in tasks:
        pending, total = counts.get(task.id, (0, 0))
        summaries.append(
            TaskSummary(
                **TaskOut.model_validate(task, from_attributes=True).model_dump(),
                course_subject_label=labels.get(task.course_subject_id, ""),
                pending_submissions=pending,
                total_submissions=total,
            )
        )
    return summaries


async def _course_subject_labels(
    session: AsyncSession,
    school_id: uuid.UUID,
    tasks: list[Task],
) -> dict[uuid.UUID, str]:
    """Resolve the "course - subject" label of each task's course subject."""
    if not tasks:
        return {}

    from sqlalchemy import select

    from app.db.models import Course, CourseSubject, Subject

    subject_ids = {task.course_subject_id for task in tasks}
    rows = await session.execute(
        select(CourseSubject.id, Course.name, Subject.name)
        .join(Course, Course.id == CourseSubject.course_id)
        .join(Subject, Subject.id == CourseSubject.subject_id)
        .where(
            CourseSubject.id.in_(subject_ids),
            CourseSubject.school_id == school_id,
        )
    )
    return {row[0]: f"{row[1]} - {row[2]}" for row in rows.all()}


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
async def create_task(
    body: TaskCreate,
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> TaskOut:
    """Post a task to a course subject."""
    school_id = context.require_any_membership().school_id

    if not await can_write_course_subject(
        session,
        context=context,
        school_id=school_id,
        course_subject_id=body.course_subject_id,
    ):
        raise ForbiddenError(
            "Only the teacher assigned to this course subject can post tasks.",
            code="course_subject_forbidden",
        )

    task = await operations.create_task(
        session,
        school_id=school_id,
        posted_by=context.user_id,
        course_subject_id=body.course_subject_id,
        title=body.title,
        description=body.description,
        due_at=body.due_at,
        max_score=body.max_score,
        attachment_path=_check_attachment(school_id, body.course_subject_id, body.attachment_path),
        attachment_name=body.attachment_name,
        attachment_type=body.attachment_type,
    )
    await session.commit()
    return TaskOut.model_validate(task, from_attributes=True)


def _check_attachment(
    school_id: uuid.UUID,
    course_subject_id: uuid.UUID,
    path: str | None,
) -> str | None:
    """The file of a task has to be a file of that course subject.

    The path of a file says who owns it: a task may only carry a file
    of the matter it belongs to.
    """
    if path is None:
        return None

    prefix = f"class-content/{school_id}/{course_subject_id}/"
    if not path.startswith(prefix):
        raise ForbiddenError(
            "El archivo adjunto no pertenece a esa materia.",
            code="attachment_forbidden",
        )
    return path


def _check_submission_file(
    school_id: uuid.UUID,
    task_id: uuid.UUID,
    student_id: uuid.UUID,
    path: str | None,
) -> str | None:
    """The file of a delivery has to be the file that was uploaded for it.

    Without the check a student could point a delivery at the file of a
    classmate.
    """
    if path is None:
        return None

    prefix = f"task-submissions/{school_id}/{task_id}/{student_id}/"
    if not path.startswith(prefix):
        raise ForbiddenError(
            "El archivo de la entrega no es tuyo.",
            code="submission_file_forbidden",
        )
    return path


def _assert_open(task: Task) -> None:
    """A task whose deadline has passed no longer takes deliveries."""
    due = task.due_at
    if due is None:
        return
    if due.tzinfo is None:
        due = due.replace(tzinfo=UTC)
    if due < datetime.now(UTC):
        raise ValidationError(
            "La fecha límite de la tarea ya pasó.",
            code="task_closed",
        )


@router.patch("/{task_id}", response_model=TaskOut)
async def update_task(
    body: TaskUpdate,
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    task_id: Annotated[uuid.UUID, Path()],
) -> TaskOut:
    """Update a task."""
    school_id = context.require_any_membership().school_id

    task = await operations.get_task(session, task_id=task_id, school_id=school_id)

    if not await can_write_course_subject(
        session,
        context=context,
        school_id=school_id,
        course_subject_id=task.course_subject_id,
    ):
        raise ForbiddenError(
            "Only the teacher assigned to this course subject can edit it.",
            code="course_subject_forbidden",
        )

    changes = _changes(body)

    # Moving a task needs write access to the destination too: otherwise
    # a task of one class ends up in another one without permission.
    destination = task.course_subject_id
    requested = changes.get("course_subject_id")
    if requested is not None and requested != task.course_subject_id:
        destination = uuid.UUID(str(requested))
        if not await can_write_course_subject(
            session,
            context=context,
            school_id=school_id,
            course_subject_id=destination,
        ):
            raise ForbiddenError(
                "Only the teacher assigned to that course subject can move the task there.",
                code="course_subject_forbidden",
            )

    # The file has to belong to the destination course subject, not the origin.
    if changes.get("attachment_path") is not None:
        changes["attachment_path"] = _check_attachment(
            school_id, destination, str(changes["attachment_path"])
        )

    updated = await operations.update_task(
        session,
        task_id=task_id,
        school_id=school_id,
        changes=changes,
    )
    await session.commit()
    return TaskOut.model_validate(updated, from_attributes=True)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    task_id: Annotated[uuid.UUID, Path()],
) -> Response:
    """Delete a task."""
    school_id = context.require_any_membership().school_id

    task = await operations.get_task(session, task_id=task_id, school_id=school_id)

    if not await can_delete_course_subject(
        session,
        context=context,
        school_id=school_id,
        course_subject_id=task.course_subject_id,
    ):
        raise ForbiddenError(
            "Only the teacher assigned to this course subject can delete it.",
            code="course_subject_forbidden",
        )

    await operations.delete_task(session, task_id=task_id, school_id=school_id)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Submissions
# ---------------------------------------------------------------------------


@router.get("/submissions", response_model=list[SubmissionOut])
async def list_submissions(
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    task_id: Annotated[uuid.UUID | None, Query()] = None,
) -> list[SubmissionOut]:
    """List the submissions the caller may read."""
    school_id = context.require_any_membership().school_id
    role = context.role_in(school_id)

    if role == SchoolRole.STUDENT:
        rows = await operations.list_submissions(
            session,
            school_id=school_id,
            task_id=task_id,
            student_id=context.user_id,
        )
        return [SubmissionOut.model_validate(r, from_attributes=True) for r in rows]

    if role == SchoolRole.SCHOOL_ADMIN:
        rows = await operations.list_submissions(session, school_id=school_id, task_id=task_id)
        return [SubmissionOut.model_validate(r, from_attributes=True) for r in rows]

    candidate = await operations.list_submissions(session, school_id=school_id, task_id=task_id)
    visible: list[SubmissionOut] = []
    for submission in candidate:
        task = await operations.get_task(session, task_id=submission.task_id, school_id=school_id)
        if await can_read_course_subject(
            session,
            context=context,
            school_id=school_id,
            course_subject_id=task.course_subject_id,
        ):
            visible.append(SubmissionOut.model_validate(submission, from_attributes=True))
    return visible


@router.post(
    "/submissions",
    response_model=SubmissionOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_submission(
    body: SubmissionCreate,
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    task_id: Annotated[uuid.UUID, Query()],
) -> SubmissionOut:
    """Submit an answer for a task.

    Only draft or submitted can be set here, and a task whose deadline
    has passed takes nothing.
    """
    school_id = context.require_any_membership().school_id

    task = await operations.get_task(session, task_id=task_id, school_id=school_id)

    if not await can_read_course_subject(
        session,
        context=context,
        school_id=school_id,
        course_subject_id=task.course_subject_id,
    ):
        raise ForbiddenError(
            "You do not have access to this course subject.",
            code="course_subject_forbidden",
        )

    if body.status not in (TaskSubmissionStatus.DRAFT, TaskSubmissionStatus.SUBMITTED):
        raise ForbiddenError(
            "Una entrega solo puede crearse como borrador o enviada.",
            code="submission_status_forbidden",
        )
    _assert_open(task)

    submission = await operations.create_submission(
        session,
        school_id=school_id,
        task_id=task_id,
        student_id=context.user_id,
        body=body.body,
        file_path=_check_submission_file(school_id, task_id, context.user_id, body.file_path),
        status=body.status,
    )
    await session.commit()
    return SubmissionOut.model_validate(submission, from_attributes=True)


@router.patch("/submissions/{submission_id}", response_model=SubmissionOut)
async def update_submission(
    body: SubmissionUpdate,
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    submission_id: Annotated[uuid.UUID, Path()],
) -> SubmissionOut:
    """Edit a submission, or grade it.

    A student edits their own and a teacher of the course subject
    grades it: the route keeps the two apart, so a student cannot set
    their own grade.
    """
    school_id = context.require_any_membership().school_id

    submission = await operations.get_submission(
        session, submission_id=submission_id, school_id=school_id
    )
    task = await operations.get_task(session, task_id=submission.task_id, school_id=school_id)

    is_owner = submission.student_id == context.user_id
    is_teacher = await can_write_course_subject(
        session,
        context=context,
        school_id=school_id,
        course_subject_id=task.course_subject_id,
    )

    if not is_owner and not is_teacher:
        raise ForbiddenError(
            "You do not have access to this submission.",
            code="submission_forbidden",
        )

    changes = _changes(body)
    if not is_teacher:
        # Setting it back to `draft` would wipe the grade the teacher gave.
        forbidden = {"grade", "feedback", "graded_by", "graded_at"}
        if forbidden & set(changes):
            raise ForbiddenError(
                "Only the teacher can grade a submission.",
                code="grading_forbidden",
            )
        new_status = changes.get("status")
        if new_status is not None and new_status not in (
            TaskSubmissionStatus.DRAFT,
            TaskSubmissionStatus.SUBMITTED,
        ):
            raise ForbiddenError(
                "Only the teacher can grade or return a submission.",
                code="grading_forbidden",
            )
        if submission.status == TaskSubmissionStatus.GRADED:
            raise ForbiddenError(
                "Una entrega calificada ya no se puede editar.",
                code="submission_locked",
            )
        _assert_open(task)
        if "file_path" in changes:
            _check_submission_file(school_id, submission.task_id, context.user_id, body.file_path)

    updated = await operations.update_submission(
        session,
        submission_id=submission_id,
        school_id=school_id,
        changes=changes,
    )

    if is_teacher and "grade" in changes and updated.graded_by is None:
        updated.graded_by = context.user_id

    await session.commit()
    return SubmissionOut.model_validate(updated, from_attributes=True)


@router.delete(
    "/submissions/{submission_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_submission(
    context: Annotated[RequestContext, Depends(get_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    submission_id: Annotated[uuid.UUID, Path()],
) -> Response:
    """Delete a submission. Only its owner can do that."""
    school_id = context.require_any_membership().school_id

    submission = await operations.get_submission(
        session, submission_id=submission_id, school_id=school_id
    )

    if submission.student_id != context.user_id:
        raise ForbiddenError(
            "Only the owner can delete a submission.",
            code="submission_forbidden",
        )

    await operations.delete_submission(session, submission_id=submission_id, school_id=school_id)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


__all__ = ["router"]
