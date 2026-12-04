import { describe, expect, it } from "vitest";

import type { AcademicPeriod } from "@/features/academics/types";
import {
  averageOfPeriod,
  averageOfRowInPeriod,
  compositionLabel,
  compositionOf,
  currentPeriodName,
  pendingTasks,
  periodOfDate,
  teacherOfSubject,
  trendOf,
  urgencyOf,
  worksBySubject,
  worksOfPeriod,
  yearAverage,
} from "@/features/student/student-data";
import type { GradedWork } from "@/features/student/types";
import type { StudentTeacher } from "@/lib/api/types";
import type { StudentGradeRow } from "@/lib/grades/types";
import type { TaskSubmission, TaskSummary } from "@/lib/storage/types";

/** A task, with the fields the helper reads. */
function task(changes: Partial<TaskSummary> = {}): TaskSummary {
  return {
    id: "t1",
    school_id: "s1",
    course_subject_id: "cs1",
    posted_by: "u1",
    title: "Tarea",
    description: null,
    due_at: null,
    max_score: null,
    attachment_path: null,
    attachment_name: null,
    attachment_type: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    course_subject_label: "Matemática",
    pending_submissions: 0,
    total_submissions: 0,
    ...changes,
  };
}

/** A delivery of a task. */
function submission(changes: Partial<TaskSubmission> = {}): TaskSubmission {
  return {
    id: "sub1",
    school_id: "s1",
    task_id: "t1",
    student_id: "u2",
    body: null,
    file_path: null,
    status: "submitted",
    submitted_at: "2026-03-02T00:00:00Z",
    grade: null,
    feedback: null,
    graded_by: null,
    graded_at: null,
    created_at: "2026-03-02T00:00:00Z",
    updated_at: "2026-03-02T00:00:00Z",
    ...changes,
  };
}

/** A row of the grade sheet of the student. */
function gradeRow(changes: Partial<StudentGradeRow> = {}): StudentGradeRow {
  return {
    course_subject_id: "cs1",
    subject_name: "Matemática",
    subject_area: "Matemáticas",
    grades: { "Primer periodo": 4, "Segundo periodo": 3 },
    average: 3.5,
    ...changes,
  };
}

/** A period of the school. */
function period(changes: Partial<AcademicPeriod> = {}): AcademicPeriod {
  return {
    id: "p1",
    school_id: "s1",
    name: "Primer periodo",
    modality: "bimestre",
    start_date: "2026-01-01",
    end_date: "2026-03-31",
    is_current: false,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...changes,
  };
}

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

describe("the average of the student", () => {
  it("is the mean of the scores of the period", () => {
    const rows = [
      gradeRow({ grades: { "Primer periodo": 4 } }),
      gradeRow({ course_subject_id: "cs2", grades: { "Primer periodo": 3 } }),
    ];

    expect(averageOfPeriod(rows, "Primer periodo")).toBe(3.5);
  });

  it("has no average when the period has no scores", () => {
    expect(averageOfPeriod([gradeRow()], "Tercer periodo")).toBeNull();
  });

  it("falls back to the year when there is no period to read", () => {
    expect(averageOfRowInPeriod(gradeRow(), null)).toBe(3.5);
  });

  it("is the mean of the averages of the subjects for the year", () => {
    const rows = [
      gradeRow({ average: 4 }),
      gradeRow({ course_subject_id: "cs2", average: 3 }),
      gradeRow({ course_subject_id: "cs3", average: null }),
    ];

    expect(yearAverage(rows)).toBe(3.5);
  });
});

describe("the period a day belongs to", () => {
  const periods = [
    period({ id: "p1", name: "Primer periodo" }),
    period({
      id: "p2",
      name: "Segundo periodo",
      start_date: "2026-04-01",
      end_date: "2026-06-30",
    }),
  ];

  it("finds the period that was open", () => {
    expect(periodOfDate("2026-05-10T12:00:00Z", periods)?.name).toBe("Segundo periodo");
  });

  it("takes the last day of the period whole", () => {
    expect(periodOfDate("2026-03-31T18:00:00Z", periods)?.name).toBe("Primer periodo");
  });

  it("knows the period the school is in", () => {
    const current = period({ id: "p2", name: "Segundo periodo", is_current: true });
    expect(currentPeriodName([period({}), current])).toBe("Segundo periodo");
  });
});

describe("the work that was graded in a period", () => {
  const periods = [period({ id: "p1", name: "Primer periodo" })];

  it("keeps the work that was graded inside the period", () => {
    const works = [
      {
        id: "w1",
        title: "Tarea 1",
        subject: "Matemática",
        courseSubjectId: "cs1",
        kind: "Tarea" as const,
        teacher: null,
        date: "2026-02-10T00:00:00Z",
        score: "4,0",
      },
      {
        id: "w2",
        title: "Tarea 2",
        subject: "Matemática",
        courseSubjectId: "cs1",
        kind: "Tarea" as const,
        teacher: null,
        date: "2026-06-10T00:00:00Z",
        score: "3,0",
      },
    ];

    expect(worksOfPeriod(works, periods, "Primer periodo").map((work) => work.id)).toEqual(["w1"]);
  });

  it("shows everything when the school does not say the dates of the period", () => {
    const works = [
      {
        id: "w1",
        title: "Tarea 1",
        subject: "Matemática",
        courseSubjectId: "cs1",
        kind: "Tarea" as const,
        teacher: null,
        date: null,
        score: "4,0",
      },
    ];

    expect(worksOfPeriod(works, [], "Primer periodo")).toHaveLength(1);
  });
});

describe("the pieces a note is made of", () => {
  const work = (changes: Partial<GradedWork> = {}): GradedWork => ({
    id: "w1",
    title: "Trabajo",
    subject: "Matemática",
    courseSubjectId: "cs1",
    kind: "Tarea",
    teacher: null,
    date: "2026-02-10T00:00:00Z",
    score: "4,0",
    ...changes,
  });

  it("counts the tasks and the evaluations apart", () => {
    const composition = compositionOf([
      work(),
      work({ id: "w2" }),
      work({ id: "w3", kind: "Evaluación" }),
    ]);

    expect(composition).toEqual({ tasks: 2, evaluations: 1, total: 3 });
  });

  it("writes the composition the way it is read", () => {
    expect(compositionLabel(compositionOf([work(), work({ id: "w2", kind: "Evaluación" })]))).toBe(
      "1 tarea · 1 evaluación",
    );
    expect(compositionLabel(compositionOf([work(), work({ id: "w2" })]))).toBe("2 tareas");
  });

  it("says when there is no work behind the note", () => {
    expect(compositionLabel(compositionOf([]))).toBe("Sin trabajos calificados");
  });

  it("groups the work by the subject it belongs to", () => {
    const groups = worksBySubject([
      work(),
      work({ id: "w2", courseSubjectId: "cs2" }),
      work({ id: "w3" }),
    ]);

    expect(groups.get("cs1")?.map((row) => row.id)).toEqual(["w1", "w3"]);
    expect(groups.get("cs2")?.map((row) => row.id)).toEqual(["w2"]);
  });
});

describe("how a note moved between periods", () => {
  const names = ["Primer periodo", "Segundo periodo"];

  it("says that the note went up", () => {
    const row = gradeRow({ grades: { "Primer periodo": 3, "Segundo periodo": 4 } });
    expect(trendOf(row, names)).toBe("up");
  });

  it("says that the note went down", () => {
    const row = gradeRow({ grades: { "Primer periodo": 4, "Segundo periodo": 3 } });
    expect(trendOf(row, names)).toBe("down");
  });

  it("has no trend with a single period", () => {
    const row = gradeRow({ grades: { "Primer periodo": 4 } });
    expect(trendOf(row, ["Primer periodo"])).toBeNull();
  });
});
