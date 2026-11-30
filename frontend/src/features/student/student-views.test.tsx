import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AcademicPeriod } from "@/features/academics/types";
import type { StudentEvaluation } from "@/features/student/use-evaluations";
import type { MySubject } from "@/features/student/use-my-subjects";
import type { LibraryPage } from "@/lib/library/library";
import type { StudentGradeRow } from "@/lib/grades/types";
import type { TaskSubmission, TaskSummary } from "@/lib/storage/types";

// The session of a signed-in student.
const session = {
  primarySchoolId: "s1",
  user: { id: "u1" },
  profile: { full_name: "Sofía Ramírez" },
};

const periods: AcademicPeriod[] = [
  {
    id: "p1",
    school_id: "s1",
    name: "Primer periodo",
    modality: "bimestre",
    start_date: "2026-01-01",
    end_date: "2026-03-31",
    is_current: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const subjects: MySubject[] = [
  {
    id: "cs1",
    school_id: "s1",
    course_id: "c1",
    subject_id: "sub1",
    course_name: "Noveno A",
    subject_name: "Matemática",
    subject_area: "Matemáticas",
    assigned_teachers: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const tasks: TaskSummary[] = [
  {
    id: "t1",
    school_id: "s1",
    course_subject_id: "cs1",
    posted_by: "u9",
    title: "Ecuaciones de primer grado",
    description: "Hoja 1",
    due_at: "2026-03-20T00:00:00Z",
    max_score: null,
    attachment_path: null,
    attachment_name: null,
    attachment_type: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    course_subject_label: "Matemática",
    pending_submissions: 0,
    total_submissions: 1,
  },
];

const submissions: TaskSubmission[] = [];

const evaluations: StudentEvaluation[] = [];

const gradeRows: StudentGradeRow[] = [
  {
    course_subject_id: "cs1",
    subject_name: "Matemática",
    subject_area: "Matemáticas",
    grades: { "Primer periodo": 4.2 },
    average: 4.2,
  },
];

const libraryPage: LibraryPage = {
  items: [],
  total: 7,
  available_total: 7,
  page: 1,
  per_page: 12,
  pages: 1,
  areas: ["Matemáticas"],
  audiences: ["students"],
};

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  useRouteContext: () => ({ session }),
  redirect: () => new Error("redirect"),
  Link: ({ children }: { children?: unknown }) => children,
}));

vi.mock("@/features/academics/hooks", () => ({
  useAcademicPeriods: () => ({ data: periods, isLoading: false, isError: false }),
}));

vi.mock("@/features/student/use-my-subjects", () => ({
  useMySubjects: () => ({ items: subjects, courseIds: ["c1"], isLoading: false, isError: false }),
}));

vi.mock("@/features/student/use-my-submissions", () => ({
  useMySubmissions: () => ({ data: submissions, isLoading: false, isError: false }),
  useSaveSubmission: () => ({ mutateAsync: vi.fn(), isPending: false, isError: false }),
}));

vi.mock("@/features/student/use-my-teachers", () => ({
  useMyTeachers: () => ({
    data: [{ user_id: "u9", full_name: "Ana Pérez", email: null, subjects: ["Matemática"] }],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/features/student/use-my-content", () => ({
  useMyContent: () => ({
    data: [
      {
        id: "ci1",
        school_id: "s1",
        course_subject_id: "cs1",
        posted_by: "u9",
        title: "Funciones lineales",
        description: null,
        kind: "document",
        storage_path: null,
        external_url: null,
        body: null,
        posted_at: "2026-02-01T00:00:00Z",
        created_at: "2026-02-01T00:00:00Z",
        updated_at: "2026-02-01T00:00:00Z",
        subject_name: "Matemática",
        course_name: "Noveno A",
      },
    ],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/features/student/use-evaluations", () => ({
  useStudentEvaluations: () => ({ data: evaluations, isLoading: false, isError: false }),
}));

vi.mock("@/lib/grades/student", () => ({
  useStudentGrades: () => ({
    data: { rows: gradeRows, periods: [{ id: "p1", name: "Primer periodo" }] },
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/lib/storage/hooks", () => ({
  useTasks: () => ({ data: tasks, isLoading: false, isError: false }),
}));

vi.mock("@/lib/library/library", () => ({
  useLibrary: () => ({ data: libraryPage, isLoading: false, isError: false }),
  LIBRARY_PAGE_SIZE: 12,
}));

vi.mock("@/features/resources/library-grid", () => ({
  LibraryGrid: () => <p>La estantería de la biblioteca</p>,
}));

// React needs to know it is running inside a test to allow `act`.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Render a screen and return the text it drew. */
async function render(element: React.ReactNode): Promise<string> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(element);
  });

  const text = container.textContent ?? "";

  await act(async () => {
    root.unmount();
  });
  container.remove();

  return text;
}

describe("the home of the student", () => {
  it("greets the student and gives the figures of the day", async () => {
    const { StudentHome } = await import("@/features/student/screens/student-home");
    const text = await render(<StudentHome />);

    expect(text).toContain("Hola, Sofía");
    expect(text).toContain("Tenés 1 tarea pendiente y 7 recursos en tu biblioteca.");
    expect(text).toContain("Promedio del periodo");
    expect(text).toContain("4,20");
    expect(text).toContain("Funciones lineales");
    expect(text).toContain("Ecuaciones de primer grado");
  });
});

describe("the subjects of the student", () => {
  it("lists every subject with its teacher and its average", async () => {
    const { EstudianteMaterias } = await import("@/features/student/screens/student-subjects");
    const text = await render(<EstudianteMaterias />);

    expect(text).toContain("Matemática");
    expect(text).toContain("Noveno A");
    expect(text).toContain("Ana Pérez");
    expect(text).toContain("4,20");
  });
});

describe("the tasks of the student", () => {
  it("lists the works and the action they need", async () => {
    const { Tareas } = await import("@/features/student/screens/student-tasks");
    const text = await render(<Tareas />);

    expect(text).toContain("Ecuaciones de primer grado");
    expect(text).toContain("Pendiente");
    expect(text).toContain("Entregar");
  });
});

describe("the grades of the student", () => {
  it("shows the average of the period", async () => {
    const { Calificaciones } = await import("@/features/student/screens/student-grades");
    const text = await render(<Calificaciones />);

    expect(text).toContain("Calificaciones");
    expect(text).toContain("Promedios por materia");
    expect(text).toContain("4,20");
    expect(text).toContain("Promedio del periodo");
  });
});

describe("the library of the student", () => {
  it("shows the shelf of the resources", async () => {
    const { EstudianteBiblioteca } = await import("@/features/student/screens/student-library");
    const text = await render(<EstudianteBiblioteca />);

    expect(text).toContain("Biblioteca");
    expect(text).toContain("La estantería de la biblioteca");
  });
});
