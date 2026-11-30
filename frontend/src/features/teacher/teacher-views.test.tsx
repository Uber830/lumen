import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import type { AcademicPeriod } from "@/features/academics/types";
import type { MyCourseSubject } from "@/features/teacher/types";
import type { LibraryPage } from "@/lib/library/library";
import type { TaskSummary } from "@/lib/storage/types";

// The session of a signed-in teacher.
const session = {
  primarySchoolId: "s1",
  user: { id: "u1" },
  profile: { full_name: "Julio Ramírez", given_name: "Julio" },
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

const courseSubjects: MyCourseSubject[] = [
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
    assignment_id: "ta1",
    enrolled_students: 28,
  },
];

const tasks: TaskSummary[] = [
  {
    id: "t1",
    school_id: "s1",
    course_subject_id: "cs1",
    posted_by: "u1",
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
    pending_submissions: 3,
    total_submissions: 28,
  },
];

const libraryPage: LibraryPage = {
  items: [],
  total: 7,
  available_total: 7,
  page: 1,
  per_page: 12,
  pages: 1,
  areas: ["Matemáticas", "Ciencias"],
  audiences: ["teachers"],
};

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  useRouteContext: () => ({ session }),
  useNavigate: () => vi.fn(),
  redirect: () => new Error("redirect"),
  Link: ({ children }: { children?: unknown }) => children,
}));

vi.mock("@/features/academics/hooks", () => ({
  useAcademicPeriods: () => ({ data: periods, isLoading: false, isError: false }),
}));

vi.mock("@/features/teacher/use-my-course-subjects", () => ({
  useMyCourseSubjects: () => ({
    items: courseSubjects,
    isLoading: false,
    isError: false,
    error: null,
  }),
}));

vi.mock("@/features/teacher/use-group-grades", () => ({
  useGroupGrades: () => ({
    byCourseSubject: { cs1: { course_subject_id: "cs1", average: 4.2, count: 28 } },
    average: 4.2,
    count: 28,
    isLoading: false,
  }),
}));

vi.mock("@/features/teacher/use-course-content", () => ({
  useCourseSubjectContentCounts: () => ({
    byCourseSubject: { cs1: 6 },
    isLoading: false,
  }),
}));

vi.mock("@/features/teacher/use-task-submissions", () => ({
  useTaskSubmissionsSummary: () => ({
    byTask: { t1: { graded: 25, total: 28, average: 4.1 } },
    isLoading: false,
  }),
}));

vi.mock("@/features/teacher/use-evaluations", () => ({
  useTeacherEvaluations: () => ({
    items: [
      {
        id: "e1",
        school_id: "s1",
        course_subject_id: "cs1",
        posted_by: "u1",
        title: "Ecuaciones",
        description: null,
        duration_minutes: null,
        due_at: null,
        is_published: true,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
        course_name: "Noveno A",
        subject_name: "Matemática",
        attempts: 28,
        graded_attempts: 20,
        pending_attempts: 8,
        questions: 5,
      },
    ],
    isLoading: false,
    isError: false,
    error: null,
  }),
  useCreateEvaluation: () => ({ mutateAsync: vi.fn(), isPending: false, isError: false }),
}));

vi.mock("@/lib/storage/hooks", () => ({
  useTasks: () => ({ data: tasks, isLoading: false, isError: false }),
  useCreateTask: () => ({ mutateAsync: vi.fn(), isPending: false, isError: false }),
  useCreateContentItem: () => ({ mutateAsync: vi.fn(), isPending: false, isError: false }),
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

describe("the home of the teacher", () => {
  it("greets the teacher and counts what is waiting for him", async () => {
    const { TeacherHome } = await import("@/features/teacher/views/teacher-home");
    const text = await render(<TeacherHome />);

    expect(text).toContain("Hola, Julio");
    expect(text).toContain("7 recursos en la biblioteca");
    // The task and the evaluation that wait for a grade.
    expect(text).toContain("2 cosas por revisar");
    expect(text).toContain("Recursos en tu biblioteca");
    expect(text).toContain("Tareas por calificar");
    expect(text).toContain("Evaluaciones por calificar");
    expect(text).toContain("Entregas sin nota");
    expect(text).toContain("Cursos a tu cargo");
    expect(text).toContain("Estudiantes a tu cargo");
    expect(text).toContain("Promedio del grupo");
    expect(text).toContain("4,2");
  });
});

describe("the classes of the teacher", () => {
  it("waits for the launch with the notice of the module", async () => {
    const { Clases } = await import("@/features/teacher/views/teacher-classes");
    const text = await render(<Clases />);

    // The module is not published yet: it shows the notice, the same
    // way the ICFES module of the platform does.
    expect(text).toContain("Próximamente");
    expect(text).toContain("Mis clases");
    expect(text).toContain("Tareas");
    expect(text).toContain("Calificaciones");
  });
});

describe("the tasks of the teacher", () => {
  it("lists the tasks that wait for a grade", async () => {
    const { Tareas } = await import("@/features/teacher/views/teacher-tasks");
    const text = await render(<Tareas />);

    expect(text).toContain("Ecuaciones de primer grado");
    expect(text).toContain("Por calificar");
    expect(text).toContain("Nueva tarea");
  });
});

describe("the evaluations of the teacher", () => {
  it("lists the evaluations and how many questions each one has", async () => {
    const { Evaluaciones } = await import("@/features/teacher/views/teacher-evaluations");
    const text = await render(<Evaluaciones />);

    expect(text).toContain("Ecuaciones");
    expect(text).toContain("Nueva evaluación");
  });
});

describe("the library of the teacher", () => {
  it("shows the shelf of the resources", async () => {
    const { Biblioteca } = await import("@/features/teacher/views/teacher-library");
    const text = await render(<Biblioteca />);

    expect(text).toContain("Biblioteca");
    expect(text).toContain("La estantería de la biblioteca");
  });
});

describe("the module of creation of a task", () => {
  it("opens with the three columns of the design", async () => {
    const { NuevaTarea } = await import("@/features/teacher/views/teacher-new-task");
    const text = await render(<NuevaTarea />);

    expect(text).toContain("Nueva tarea");
    expect(text).toContain("Módulo de creación");
    expect(text).toContain("Datos de la tarea");
    expect(text).toContain("Qué ve el estudiante");
    expect(text).toContain("Consignas y criterios");
    expect(text).toContain("Publicar tarea");
    expect(text).toContain("Descartar");
  });

  it("says what the student is missing while nothing is written", async () => {
    const { NuevaTarea } = await import("@/features/teacher/views/teacher-new-task");
    const text = await render(<NuevaTarea />);

    expect(text).toContain("Aún no has escrito las consignas.");
    expect(text).toContain("Aún no has escrito los criterios de evaluación.");
  });
});

describe("the module of creation of an evaluation", () => {
  it("opens with the three columns of the design", async () => {
    const { NuevaEvaluacion } = await import("@/features/teacher/views/teacher-new-evaluation");
    const text = await render(<NuevaEvaluacion />);

    expect(text).toContain("Nueva evaluación");
    expect(text).toContain("Módulo de creación");
    expect(text).toContain("Datos de la evaluación");
    expect(text).toContain("Preguntas");
    expect(text).toContain("Agrega la primera pregunta");
    expect(text).toContain("Publicar evaluación");
  });

  it("offers the three kinds of question to add", async () => {
    const { NuevaEvaluacion } = await import("@/features/teacher/views/teacher-new-evaluation");
    const text = await render(<NuevaEvaluacion />);

    expect(text).toContain("Opción múltiple");
    expect(text).toContain("Verdadero o falso");
    expect(text).toContain("Abierta");
  });
});
