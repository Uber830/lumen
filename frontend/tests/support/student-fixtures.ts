import type { AcademicPeriod } from "@/features/academics/types";
import type { StudentEvaluation } from "@/features/student/use-evaluations";
import type { MySubject } from "@/features/student/use-my-subjects";
import type { StudentGradeRow } from "@/lib/grades/types";
import type { LibraryPage } from "@/lib/library/library";
import type { TaskSubmission, TaskSummary } from "@/lib/storage/types";

/** The session of a signed-in student. */
export const session = {
  primarySchoolId: "s1",
  user: { id: "u1" },
  profile: { full_name: "Sofía Ramírez" },
};

export const periods: AcademicPeriod[] = [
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

export const subjects: MySubject[] = [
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

export const tasks: TaskSummary[] = [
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
    course_subject_label: "Noveno A - Matemática",
    pending_submissions: 0,
    total_submissions: 1,
  },
  {
    id: "t2",
    school_id: "s1",
    course_subject_id: "cs1",
    posted_by: "u9",
    title: "Taller de porcentajes",
    description: "Hoja 2",
    due_at: "2026-02-01T00:00:00Z",
    max_score: null,
    attachment_path: null,
    attachment_name: null,
    attachment_type: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    course_subject_label: "Noveno A - Matemática",
    pending_submissions: 0,
    total_submissions: 1,
  },
];

// The delivery of the second task is already graded: it is one of the
// pieces the note of the period is made of.
export const submissions: TaskSubmission[] = [
  {
    id: "sub1",
    school_id: "s1",
    task_id: "t2",
    student_id: "u1",
    body: null,
    file_path: null,
    status: "graded",
    submitted_at: "2026-02-05T00:00:00Z",
    grade: "4.5",
    feedback: null,
    graded_by: "u9",
    graded_at: "2026-02-10T00:00:00Z",
    created_at: "2026-02-05T00:00:00Z",
    updated_at: "2026-02-10T00:00:00Z",
  },
];

export const evaluations: StudentEvaluation[] = [
  {
    id: "e1",
    school_id: "s1",
    course_subject_id: "cs1",
    posted_by: "u9",
    title: "Evaluación de ecuaciones",
    description: "7 preguntas tipo ICFES",
    duration_minutes: 45,
    due_at: "2026-03-25T00:00:00Z",
    is_published: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    subject_name: "Matemática",
    course_name: "Noveno A",
    attempt: null,
  },
];

export const gradeRows: StudentGradeRow[] = [
  {
    course_subject_id: "cs1",
    subject_name: "Matemática",
    subject_area: "Matemáticas",
    grades: { "Primer periodo": 4.2 },
    average: 4.2,
  },
];

export const libraryPage: LibraryPage = {
  items: [],
  total: 7,
  available_total: 7,
  page: 1,
  per_page: 12,
  pages: 1,
  areas: ["Matemáticas"],
  audiences: ["students"],
};
