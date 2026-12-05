import { describe, expect, it } from "vite-plus/test";

import {
  compositionLabel,
  compositionOf,
  worksBySubject,
  worksOfPeriod,
} from "@/features/student/student-data";
import type { GradedWork } from "@/features/student/types";

import { period } from "../../../support/student-builders";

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
