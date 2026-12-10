"""End-to-end check of the notifications module against the local dev DB.

It drives the real HTTP API: sign in as the platform team, create a
school with its administrator, invite a teacher and a student, build
the academic structure, and then walk the five triggers, reading the
bell of each user after every step.

Run it with the backend listening on :8010 and DATABASE_URL pointing at
the local dev database.

Nobody signs up: the accounts are created by the platform team or by
the administrator of a school, and everybody signs in with three
credentials (the username, the code of the school and the PIN). The
platform team comes from the environment, because it is a credential of
the local development database:

    E2E_PLATFORM_USERNAME  the username of the platform team
    E2E_PLATFORM_CODE      the access code of the platform
    E2E_PLATFORM_PIN       the PIN of the platform team
"""

from __future__ import annotations

import asyncio
import os
import sys
import uuid
from typing import Any, cast

import httpx

BASE = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:8010")
PLATFORM_USERNAME = os.environ.get("E2E_PLATFORM_USERNAME", "super")
PLATFORM_CODE = os.environ.get("E2E_PLATFORM_CODE", "000000")
PLATFORM_PIN = os.environ.get("E2E_PLATFORM_PIN", "LUMEN2")

failures: list[str] = []


def check(label: str, condition: bool, detail: str = "") -> None:
    status = "OK " if condition else "FAIL"
    print(f"  [{status}] {label}" + (f" — {detail}" if detail and not condition else ""))
    if not condition:
        failures.append(label)


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def main() -> int:
    suffix = uuid.uuid4().hex[:8]
    admin_username = f"admin-notif-{suffix}"
    teacher_username = f"docente-notif-{suffix}"
    student_username = f"estudiante-notif-{suffix}"

    async with httpx.AsyncClient(base_url=BASE, timeout=30) as client:
        # --- the platform team ---------------------------------------------
        platform = await client.post(
            "/v1/auth/login",
            json={
                "username": PLATFORM_USERNAME,
                "code": PLATFORM_CODE,
                "pin": PLATFORM_PIN,
            },
        )
        check("sign in as the platform team", platform.status_code == 200, platform.text)
        if platform.status_code != 200:
            return 1
        platform_token = platform.json()["tokens"]["access_token"]

        # --- the school and its administrator ------------------------------
        provisioned = await client.post(
            "/v1/platform/schools",
            headers=auth(platform_token),
            json={
                "school_name": f"Colegio Notif {suffix}",
                "short_code": f"NF{suffix[:6].upper()}",
                "plan_code": "estandar",
                "admin_username": admin_username,
                "admin_name": "Admin de prueba",
            },
        )
        check("create the school", provisioned.status_code == 201, provisioned.text)
        if provisioned.status_code != 201:
            return 1

        access = provisioned.json()
        access_code = access["access_code"]

        admin_login = await client.post(
            "/v1/auth/login",
            json={
                "username": access["admin_username"],
                "code": access_code,
                "pin": access["admin_pin"],
            },
        )
        check("sign in as the administrator", admin_login.status_code == 200, admin_login.text)
        if admin_login.status_code != 200:
            return 1
        admin_token = admin_login.json()["tokens"]["access_token"]

        # --- the teacher and the student -----------------------------------
        teacher_id = student_id = None
        pins: dict[str, str] = {}
        for username, role in ((teacher_username, "teacher"), (student_username, "student")):
            invited = await client.post(
                "/v1/users/invitations",
                headers=auth(admin_token),
                json={"username": username, "full_name": username, "role": role},
            )
            check(f"invite the {role}", invited.status_code == 201, invited.text)
            if invited.status_code == 201:
                body = invited.json()
                # The PIN comes with the invitation: it is shown once.
                pins[role] = body["pin"]
                if role == "teacher":
                    teacher_id = body["user_id"]
                else:
                    student_id = body["user_id"]

        if not teacher_id or not student_id:
            return 1

        async def login(username: str, pin: str) -> str:
            response = await client.post(
                "/v1/auth/login",
                json={"username": username, "code": access_code, "pin": pin},
            )
            check(f"log in as {username}", response.status_code == 200, response.text)
            return str(response.json()["tokens"]["access_token"])

        teacher_token = await login(teacher_username, pins["teacher"])
        student_token = await login(student_username, pins["student"])

        # --- the academic structure ----------------------------------------
        course = await client.post(
            "/v1/academics/courses",
            headers=auth(admin_token),
            json={"name": "10mo A", "grade_label": "10"},
        )
        subject = await client.post(
            "/v1/academics/subjects",
            headers=auth(admin_token),
            json={"name": "Matematicas", "area": "Matematicas"},
        )
        check(
            "create the course and the subject",
            course.status_code == 201 and subject.status_code == 201,
        )
        if course.status_code != 201 or subject.status_code != 201:
            return 1

        course_id = course.json()["id"]
        subject_id = subject.json()["id"]

        course_subject = await client.post(
            "/v1/academics/course-subjects",
            headers=auth(admin_token),
            json={"course_id": course_id, "subject_id": subject_id},
        )
        check("offer the subject", course_subject.status_code == 201, course_subject.text)
        course_subject_id = course_subject.json()["id"]

        assignment = await client.post(
            "/v1/academics/teacher-assignments",
            headers=auth(admin_token),
            json={"course_subject_id": course_subject_id, "teacher_id": teacher_id},
        )
        check("assign the teacher", assignment.status_code == 201, assignment.text)

        enrollment = await client.post(
            "/v1/academics/student-enrollments",
            headers=auth(admin_token),
            json={"course_id": course_id, "student_id": student_id},
        )
        check("enroll the student", enrollment.status_code == 201, enrollment.text)

        # --- the trigger 1: a task posted ----------------------------------
        task = await client.post(
            "/v1/tasks",
            headers=auth(teacher_token),
            json={
                "title": "TP Ecuaciones",
                "description": "Resolver las ecuaciones del capitulo 3.",
                "course_subject_id": course_subject_id,
                "max_score": 100,
            },
        )
        check("the teacher posts a task", task.status_code == 201, task.text)
        task_id = task.json()["id"]

        rows = await notifications(client, student_token)
        check(
            "the student is told about the task",
            len(rows) == 1 and rows[0]["kind"] == "task_assigned",
            str(rows),
        )
        check(
            "the task notification has a title", bool(rows and "TP Ecuaciones" in rows[0]["title"])
        )
        check(
            "the task notification links to the tasks",
            bool(rows) and rows[0]["link"] == "/estudiante/tareas",
        )
        check(
            "the task notification carries the ids of the task",
            bool(rows) and rows[0]["payload"].get("task_id") == task_id,
            str(rows[0]["payload"]) if rows else "",
        )
        check(
            "the task notification carries the due date",
            bool(rows) and "due_at" in rows[0]["payload"],
        )

        # --- the trigger 2: a submission ------------------------------------
        submission = await client.post(
            "/v1/tasks/submissions",
            headers=auth(student_token),
            params={"task_id": task_id},
            json={"body": "Mi respuesta", "status": "submitted"},
        )
        check("the student submits the task", submission.status_code == 201, submission.text)
        submission_id = submission.json()["id"]

        teacher_rows = await notifications(client, teacher_token)
        check(
            "the teacher is told about the submission",
            len(teacher_rows) == 1 and teacher_rows[0]["kind"] == "task_submitted",
            str(teacher_rows),
        )

        # --- the trigger 3: a grading ---------------------------------------
        graded = await client.patch(
            f"/v1/tasks/submissions/{submission_id}",
            headers=auth(teacher_token),
            json={"grade": 85, "feedback": "Bien hecho", "status": "graded"},
        )
        check("the teacher grades the submission", graded.status_code == 200, graded.text)

        student_rows = await notifications(client, student_token)
        kinds = [row["kind"] for row in student_rows]
        check("the student is told about the grade", "task_graded" in kinds, str(kinds))

        # --- the trigger 4: new content --------------------------------------
        content = await client.post(
            "/v1/content/items",
            headers=auth(teacher_token),
            json={
                "title": "Clase 1: Ecuaciones",
                "kind": "text",
                "course_subject_id": course_subject_id,
                "body": "Contenido de la primera clase.",
            },
        )
        check("the teacher posts content", content.status_code == 201, content.text)

        student_rows = await notifications(client, student_token)
        kinds = [row["kind"] for row in student_rows]
        check("the student is told about the content", "content_published" in kinds, str(kinds))

        # --- the trigger 5: a chat message -----------------------------------
        conversation = await client.post(
            "/v1/chat/conversations",
            headers=auth(teacher_token),
            json={
                "title": "Grupo del grado",
                "kind": "group",
                "member_ids": [student_id],
            },
        )
        check(
            "the teacher opens a conversation", conversation.status_code == 201, conversation.text
        )
        conversation_id = conversation.json()["id"]

        sent = await client.post(
            f"/v1/chat/conversations/{conversation_id}/messages",
            headers=auth(teacher_token),
            json={"body": "Hola, revisen la tarea de ecuaciones"},
        )
        check("the teacher sends a message", sent.status_code == 201, sent.text)

        student_rows = await notifications(client, student_token)
        kinds = [row["kind"] for row in student_rows]
        check("the student is told about the message", "chat_message" in kinds, str(kinds))
        check(
            "the sender is not told about their own message",
            len(await notifications(client, teacher_token)) == 1,
        )

        # --- the preferences ------------------------------------------------
        preferences = await client.get("/v1/notifications/preferences", headers=auth(student_token))
        check("the preferences are readable", preferences.status_code == 200, preferences.text)
        entries = preferences.json()["preferences"]
        check(
            "every kind has a preference",
            {entry["kind"] for entry in entries}
            == {
                "task_assigned",
                "task_submitted",
                "task_graded",
                "content_published",
                "chat_message",
            },
            str(entries),
        )
        check(
            "the defaults are on in the app and off by email",
            all(entry["in_app"] for entry in entries)
            and not any(entry["email"] for entry in entries),
            str(entries),
        )

        changed = await client.patch(
            "/v1/notifications/preferences",
            headers=auth(student_token),
            json={"preferences": [{"kind": "task_graded", "in_app": False}]},
        )
        check("a preference is changed", changed.status_code == 200, changed.text)
        graded_entry = next(
            entry for entry in changed.json()["preferences"] if entry["kind"] == "task_graded"
        )
        check("the change is kept", graded_entry["in_app"] is False, str(graded_entry))
        check(
            "the change leaves the other channel alone",
            graded_entry["email"] is False,
            str(graded_entry),
        )

        # The student is graded, and the notification does not arrive:
        # the student turned that kind off. The comparison is against
        # the notifications the student already had, because the first
        # grading in this run did produce one.
        before_grading = [row["kind"] for row in await notifications(client, student_token)]

        posted = await client.post(
            "/v1/tasks",
            headers=auth(teacher_token),
            json={
                "title": "TP que no se avisa",
                "course_subject_id": str(course_subject_id),
            },
        )
        second_task_id = posted.json()["id"]

        submitted = await client.post(
            "/v1/tasks/submissions",
            headers=auth(student_token),
            params={"task_id": second_task_id},
            json={"body": "Otra respuesta", "status": "submitted"},
        )
        second_submission_id = submitted.json()["id"]

        await client.patch(
            f"/v1/tasks/submissions/{second_submission_id}",
            headers=auth(teacher_token),
            json={"grade": 90, "status": "graded"},
        )

        after_grading = [row["kind"] for row in await notifications(client, student_token)]
        check(
            "a kind turned off does not reach the user",
            after_grading.count("task_graded") == before_grading.count("task_graded"),
            f"before={before_grading} after={after_grading}",
        )

        # The teacher is unaffected: the preference is personal.
        teacher_kinds = [row["kind"] for row in await notifications(client, teacher_token)]
        check(
            "the preference does not silence anybody else",
            "task_submitted" in teacher_kinds,
            str(teacher_kinds),
        )

        # Turning it back on brings the notification back. It takes a
        # new grading: a submission that was already graded does not
        # notify twice.
        await client.patch(
            "/v1/notifications/preferences",
            headers=auth(student_token),
            json={"preferences": [{"kind": "task_graded", "in_app": True}]},
        )

        third = await client.post(
            "/v1/tasks",
            headers=auth(teacher_token),
            json={
                "title": "TP que si se avisa",
                "course_subject_id": str(course_subject_id),
            },
        )
        third_submission = await client.post(
            "/v1/tasks/submissions",
            headers=auth(student_token),
            params={"task_id": third.json()["id"]},
            json={"body": "Tercera respuesta", "status": "submitted"},
        )
        await client.patch(
            f"/v1/tasks/submissions/{third_submission.json()['id']}",
            headers=auth(teacher_token),
            json={"grade": 70, "status": "graded"},
        )

        after_grading = [row["kind"] for row in await notifications(client, student_token)]
        check(
            "a kind turned back on reaches the user again",
            after_grading.count("task_graded") == before_grading.count("task_graded") + 1,
            f"before={before_grading} after={after_grading}",
        )

        # --- the bell -------------------------------------------------------
        # The list is read again: the preferences section added more
        # notifications than the last read of it.
        student_rows = await notifications(client, student_token)

        counted = await client.get("/v1/notifications/unread-count", headers=auth(student_token))
        check(
            "the bell counts the unread ones",
            counted.json()["unread"] == len(student_rows),
            counted.text,
        )

        first_id = student_rows[0]["id"]
        marked = await client.post(
            f"/v1/notifications/{first_id}/read", headers=auth(student_token)
        )
        check(
            "marking one as read",
            marked.status_code == 200 and marked.json()["read_at"] is not None,
            marked.text,
        )

        counted = await client.get("/v1/notifications/unread-count", headers=auth(student_token))
        check("the count drops", counted.json()["unread"] == len(student_rows) - 1, counted.text)

        marked_all = await client.post("/v1/notifications/read-all", headers=auth(student_token))
        check(
            "marking everything as read",
            marked_all.json()["updated"] == len(student_rows) - 1,
            marked_all.text,
        )

        counted = await client.get("/v1/notifications/unread-count", headers=auth(student_token))
        check("nothing is left to read", counted.json()["unread"] == 0, counted.text)

        # --- the isolation ---------------------------------------------------
        other = await client.get("/v1/notifications", headers=auth(teacher_token))
        check(
            "the teacher only sees their own",
            all(row["kind"] != "task_graded" for row in other.json()),
            str(other.json()),
        )

    print()
    if failures:
        print(f"{len(failures)} check(s) failed: {failures}")
        return 1
    print("Every check passed.")
    return 0


async def notifications(client: httpx.AsyncClient, token: str) -> list[dict[str, Any]]:
    response = await client.get("/v1/notifications", headers=auth(token))
    assert response.status_code == 200, response.text
    return cast(list[dict[str, Any]], response.json())


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
