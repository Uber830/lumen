// =============================================================================
// The grade grid of the teacher.
// -----------------------------------------------------------------------------
// The rule that this file watches: the action of a row is the square
// button of the app (a button with a visible border), not a link that
// wears the clothes of a button.
// =============================================================================

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [] }),
}));

vi.mock("@/features/teacher/use-course-roster", () => ({
  useCourseRoster: () => ({
    students: [
      { studentId: "st1", name: "Isabel Moreno", email: "isabel@sagcor.edu.co" },
      { studentId: "st2", name: "Mariana Jansen", email: "mariana@sagcor.edu.co" },
    ],
    isLoading: false,
    isError: false,
    error: null,
  }),
}));

vi.mock("@/features/teacher/use-evaluations", () => ({
  useTeacherEvaluations: () => ({ items: [], isLoading: false, isError: false, error: null }),
}));

vi.mock("@/lib/grades/hooks", () => ({
  useGrades: () => ({ data: [], isLoading: false, isError: false }),
  useRecordGrade: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/lib/storage/hooks", () => ({
  useTasks: () => ({ data: [], isLoading: false, isError: false }),
}));

vi.mock("@/features/teacher/student-grades", () => ({
  StudentGrades: () => <p>Las notas del estudiante</p>,
}));

// React needs to know it is running inside a test to allow `act`.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The screens that are still mounted, so that they can be taken down. */
const containers: { container: HTMLElement; root: ReturnType<typeof createRoot> }[] = [];

/** Render a screen and return its container, still mounted. */
async function render(element: React.ReactNode): Promise<HTMLElement> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(element);
  });

  containers.push({ container, root });

  return container;
}

afterEach(async () => {
  for (const { container, root } of containers.splice(0)) {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  }
});

describe("the grade grid of the teacher", () => {
  it("shows the notes of the student with the square button of the app", async () => {
    const { GradeGrid } = await import("@/features/teacher/grade-grid");
    const container = await render(
      <GradeGrid
        schoolId="s1"
        courseSubjectId="cs1"
        courseId="c1"
        courseName="Noveno A"
        periodId="p1"
        periodName="Primer periodo"
      />,
    );

    const botones = Array.from(container.querySelectorAll("button")).filter((button) =>
      button.textContent?.includes("Ver notas"),
    );

    expect(botones).toHaveLength(2);

    for (const boton of botones) {
      // It is a button, not a link.
      expect(boton.tagName).toBe("BUTTON");
      expect(boton.closest("a")).toBeNull();

      // The square button of the app: the design radius and a border
      // that is drawn, so the control reads as a control.
      expect(boton.className).toContain("rounded-idx");
      expect(boton.className).toContain("border");
      expect(boton.className).not.toContain("border-transparent");

      // It says whose notes it opens.
      expect(boton.getAttribute("title")).toMatch(/^Ver las notas de /);
    }
  });
});
