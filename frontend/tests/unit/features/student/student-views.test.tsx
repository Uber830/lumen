import { describe, expect, it, vi } from "vite-plus/test";

import { mountText } from "../../../support/render";
import {
  evaluations,
  gradeRows,
  libraryPage,
  periods,
  session,
  subjects,
  submissions,
  tasks,
} from "../../../support/student-fixtures";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  useRouteContext: () => ({ session }),
  useSearch: () => ({ materia: undefined }),
  useNavigate: () => ({ navigate: vi.fn() }),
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

vi.mock("@/features/student/use-evaluations", () => ({
  useStudentEvaluations: () => ({ data: evaluations, isLoading: false, isError: false }),
  useAttemptReview: () => ({ data: null, isLoading: false, isError: false }),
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

describe("the home of the student", () => {
  it("greets the student and gives the figures of the day", async () => {
    const { StudentHome } = await import("@/features/student/screens/student-home");
    const text = await mountText(<StudentHome />);

    expect(text).toContain("Hola, Sofía");
    expect(text).toContain("Tenés 1 tarea por entregar, 1 evaluación por rendir");
    expect(text).toContain("7 recursos en tu biblioteca");
    expect(text).toContain("Promedio del periodo");
    expect(text).toContain("4,20");
    expect(text).toContain("Ecuaciones de primer grado");
    // The two kinds of work are counted apart: the card says how many of each one there are.
    expect(text).toContain("1 tarea · 1 evaluación");
    // The home is the place of the work that is owed. The material of the subjects waits for its
    // moment: it is not shown here.
    expect(text).not.toContain("Continúa donde lo dejaste");
  });
});

describe("the subjects of the student", () => {
  it("lists every subject with its teacher, its average and what is owed", async () => {
    const { EstudianteMaterias } = await import("@/features/student/screens/student-subjects");
    const text = await mountText(<EstudianteMaterias />);

    expect(text).toContain("Matemática");
    expect(text).toContain("Noveno A");
    expect(text).toContain("Ana Pérez");
    expect(text).toContain("4,20");
    // The index says what the student still owes in each subject, and the count is the way into the
    // list where that work is done.
    expect(text).toContain("Te falta entregar");
    expect(text).toContain("1 tarea");
  });
});

describe("the tasks of the student", () => {
  it("lists the works and the action they need", async () => {
    const { Tareas } = await import("@/features/student/screens/student-tasks");
    const text = await mountText(
      <Tareas
        schoolId={session.primarySchoolId}
        studentId={session.user.id}
        onMateria={() => {}}
      />,
    );

    expect(text).toContain("Ecuaciones de primer grado");
    expect(text).toContain("Pendiente");
    expect(text).toContain("Entregar");
  });

  it("does not mix the evaluations into the list of the tasks", async () => {
    const { Tareas } = await import("@/features/student/screens/student-tasks");
    const text = await mountText(
      <Tareas
        schoolId={session.primarySchoolId}
        studentId={session.user.id}
        onMateria={() => {}}
      />,
    );

    // The evaluation lives in its own screen: it never shows up here.
    expect(text).not.toContain("Evaluación de ecuaciones");
    expect(text).not.toContain("Rendir");
  });
});

describe("the evaluations of the student", () => {
  it("lists the exams and how to take them", async () => {
    const { Evaluaciones } = await import("@/features/student/screens/student-evaluations");
    const text = await mountText(
      <Evaluaciones
        schoolId={session.primarySchoolId}
        studentId={session.user.id}
        onMateria={() => {}}
      />,
    );

    expect(text).toContain("Evaluaciones");
    expect(text).toContain("Evaluación de ecuaciones");
    expect(text).toContain("Rendir");
    expect(text).toContain("45 min");
    // A task is not an exam: the task never shows up here.
    expect(text).not.toContain("Ecuaciones de primer grado");
    expect(text).not.toContain("Entregar");
  });
});

describe("the grades of the student", () => {
  it("shows the average of the period", async () => {
    const { Calificaciones } = await import("@/features/student/screens/student-grades");
    const text = await mountText(
      <Calificaciones schoolId={session.primarySchoolId} studentId={session.user.id} />,
    );

    expect(text).toContain("Calificaciones");
    expect(text).toContain("Promedios por materia");
    expect(text).toContain("4,20");
    expect(text).toContain("Promedio del periodo");
  });

  it("says what the note of each subject is made of", async () => {
    const { Calificaciones } = await import("@/features/student/screens/student-grades");
    const text = await mountText(
      <Calificaciones schoolId={session.primarySchoolId} studentId={session.user.id} />,
    );

    // The note of the period is the work of the student: the screen says how many tasks and how many
    // evaluations make it up.
    expect(text).toContain("Los trabajos que ya tienen nota");
    expect(text).toContain("Matemática");
    expect(text).toContain("1 tarea");
    // The work that is behind the note is named right below it.
    expect(text).toContain("Taller de porcentajes");
  });
});

describe("the library of the student", () => {
  it("shows the shelf of the resources", async () => {
    const { EstudianteBiblioteca } = await import("@/features/student/screens/student-library");
    const text = await mountText(<EstudianteBiblioteca />);

    expect(text).toContain("Biblioteca");
    expect(text).toContain("La estantería de la biblioteca");
  });
});
