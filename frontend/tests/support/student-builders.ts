import type { AcademicPeriod } from "@/features/academics/types";
import type { StudentGradeRow } from "@/lib/grades/types";
import type { TaskSubmission, TaskSummary } from "@/lib/storage/types";

/** A task, with the fields the helpers read. */
export function task(changes: Partial<TaskSummary> = {}): TaskSummary {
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
export function submission(changes: Partial<TaskSubmission> = {}): TaskSubmission {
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
export function gradeRow(changes: Partial<StudentGradeRow> = {}): StudentGradeRow {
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
export function period(changes: Partial<AcademicPeriod> = {}): AcademicPeriod {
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
