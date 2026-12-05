import type { AcademicPeriod } from "@/features/academics/types";
import type { MyCourseSubject } from "@/features/teacher/types";
import type { LibraryPage } from "@/lib/library/library";
import type { TaskSummary } from "@/lib/storage/types";

/** The session of a signed-in teacher. */
export const session = {
  primarySchoolId: "s1",
  user: { id: "u1" },
  profile: { full_name: "Julio Ramírez", given_name: "Julio" },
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

export const courseSubjects: MyCourseSubject[] = [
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

export const tasks: TaskSummary[] = [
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

export const libraryPage: LibraryPage = {
  items: [],
  total: 7,
  available_total: 7,
  page: 1,
  per_page: 12,
  pages: 1,
  areas: ["Matemáticas", "Ciencias"],
  audiences: ["teachers"],
};

export const teacherEvaluations = [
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
];
