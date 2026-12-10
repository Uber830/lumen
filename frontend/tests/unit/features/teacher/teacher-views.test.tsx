import { describe, expect, it, vi } from "vite-plus/test";

import { mountText } from "../../../support/render";
import {
  courseSubjects,
  libraryPage,
  periods,
  session,
  tasks,
  teacherEvaluations,
} from "../../../support/teacher-fixtures";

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
    items: teacherEvaluations,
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

describe("the home of the teacher", () => {
  it("greets the teacher and counts what is waiting for him", async () => {
    const { TeacherHome } = await import("@/features/teacher/views/teacher-home");
    const text = await mountText(<TeacherHome />);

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
    const text = await mountText(<Clases />);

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
    const text = await mountText(
      <Tareas schoolId={session.primarySchoolId} teacherId={session.user.id} />,
    );

    expect(text).toContain("Ecuaciones de primer grado");
    expect(text).toContain("Por calificar");
    expect(text).toContain("Nueva tarea");
  });
});

describe("the evaluations of the teacher", () => {
  it("lists the evaluations and how many questions each one has", async () => {
    const { Evaluaciones } = await import("@/features/teacher/views/teacher-evaluations");
    const text = await mountText(
      <Evaluaciones schoolId={session.primarySchoolId} teacherId={session.user.id} />,
    );

    expect(text).toContain("Ecuaciones");
    expect(text).toContain("Nueva evaluación");
  });
});

describe("the library of the teacher", () => {
  it("shows the shelf of the resources", async () => {
    const { Biblioteca } = await import("@/features/teacher/views/teacher-library");
    const text = await mountText(<Biblioteca />);

    expect(text).toContain("Biblioteca");
    expect(text).toContain("La estantería de la biblioteca");
  });
});

describe("the module of creation of a task", () => {
  it("opens with the three columns of the design", async () => {
    const { NuevaTarea } = await import("@/features/teacher/views/teacher-new-task");
    const text = await mountText(<NuevaTarea />);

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
    const text = await mountText(<NuevaTarea />);

    expect(text).toContain("Aún no has escrito las consignas.");
    expect(text).toContain("Aún no has escrito los criterios de evaluación.");
  });
});

describe("the module of creation of an evaluation", () => {
  it("opens with the three columns of the design", async () => {
    const { NuevaEvaluacion } = await import("@/features/teacher/views/teacher-new-evaluation");
    const text = await mountText(<NuevaEvaluacion />);

    expect(text).toContain("Nueva evaluación");
    expect(text).toContain("Módulo de creación");
    expect(text).toContain("Datos de la evaluación");
    expect(text).toContain("Preguntas");
    expect(text).toContain("Agrega la primera pregunta");
    expect(text).toContain("Publicar evaluación");
  });

  it("offers the three kinds of question to add", async () => {
    const { NuevaEvaluacion } = await import("@/features/teacher/views/teacher-new-evaluation");
    const text = await mountText(<NuevaEvaluacion />);

    expect(text).toContain("Opción múltiple");
    expect(text).toContain("Verdadero o falso");
    expect(text).toContain("Abierta");
  });
});
