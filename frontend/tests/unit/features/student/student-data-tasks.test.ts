import { describe, expect, it } from "vite-plus/test";

import { pendingTasks, teacherOfSubject, urgencyOf } from "@/features/student/student-data";
import type { StudentTeacher } from "@/lib/api/types";

import { submission, task } from "../../../support/student-builders";

describe("the tasks the student still owes", () => {
  it("leaves out the tasks that were already handed in", () => {
    const owed = pendingTasks(
      [task({ id: "t1" }), task({ id: "t2" })],
      [submission({ task_id: "t1", status: "submitted" })],
    );

    expect(owed.map((row) => row.id)).toEqual(["t2"]);
  });

  it("does not count a draft as a delivery", () => {
    const owed = pendingTasks(
      [task({ id: "t1" })],
      [submission({ task_id: "t1", status: "draft" })],
    );

    expect(owed).toHaveLength(1);
  });

  it("puts the tasks without a date last", () => {
    const owed = pendingTasks(
      [
        task({ id: "sin-fecha", due_at: null }),
        task({ id: "con-fecha", due_at: "2026-03-01T00:00:00Z" }),
      ],
      [],
    );

    expect(owed.map((row) => row.id)).toEqual(["con-fecha", "sin-fecha"]);
  });
});

describe("the urgency of a task", () => {
  const now = new Date("2026-03-10T15:00:00Z");

  it("says when the task is due today", () => {
    expect(urgencyOf("2026-03-10T23:00:00Z", now).label).toBe("Vence hoy");
  });

  it("says when the task is due tomorrow", () => {
    expect(urgencyOf("2026-03-11T10:00:00Z", now).label).toBe("Mañana");
  });

  it("says when the task is late", () => {
    expect(urgencyOf("2026-03-01T10:00:00Z", now).label).toBe("Vencida");
  });

  it("says when the task has no date", () => {
    expect(urgencyOf(null, now).label).toBe("Sin fecha");
  });
});

describe("the teacher of a subject", () => {
  const teachers: StudentTeacher[] = [
    { user_id: "u9", full_name: "Ana Pérez", email: null, subjects: ["Matemática"] },
  ];

  it("finds the teacher of the subject", () => {
    expect(teacherOfSubject(teachers, "Matemática")?.full_name).toBe("Ana Pérez");
  });

  it("has no teacher when the subject is of somebody else", () => {
    expect(teacherOfSubject(teachers, "Historia")).toBeNull();
  });
});
