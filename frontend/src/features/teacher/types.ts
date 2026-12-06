// View types derived by the teacher hooks, not raw API entities: those live in
// `@/lib/api/types`.

import type { CourseSubjectSummary } from "@/features/academics/types";
import type { Evaluation, EvaluationKind } from "@/lib/api/types";

export type MyCourseSubject = CourseSubjectSummary & {
  /** Id of the teacher_assignment row that links me to this course subject. */
  assignment_id: string;
  /** Enrolled students, taken from CourseSummary. */
  enrolled_students: number;
};

export type MyCourseSubjectsResult = {
  items: MyCourseSubject[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
};

export type RosterStudent = {
  studentId: string;
  name: string;
  email: string | null;
};

export type CourseRosterResult = {
  students: RosterStudent[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
};

// The state of an evaluation is derived from its attempts: an attempt that is not graded yet
// is work that waits.

export type TeacherEvaluation = Evaluation & {
  course_name: string;
  subject_name: string;
  attempts: number;
  graded_attempts: number;
  pending_attempts: number;
  questions: number;
};

export type TeacherEvaluationsResult = {
  items: TeacherEvaluation[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
};

/** The correct answer: the API takes exactly one of the four shapes, by kind. */
type EvaluationAnswerDraft = {
  closed_answer?: number | null;
  closed_boolean?: boolean | null;
  model_answer?: string | null;
  /** The right options, for a question with several correct answers. */
  closed_options?: number[] | null;
  /** Why the correct answer is right, in the teacher's words. */
  explanation?: string | null;
};

type EvaluationQuestionDraft = {
  kind: EvaluationKind;
  prompt: string;
  options?: string[] | null;
  points: number;
  /** The correct answer: option index, true/false or text. */
  answer: EvaluationAnswerDraft;
};

export type CreateEvaluationInput = {
  title: string;
  course_subject_id: string;
  description?: string | null;
  due_at?: string | null;
  duration_minutes?: number | null;
  is_published?: boolean;
  questions: EvaluationQuestionDraft[];
};

/** Grades of one course subject in the current period. */
export type CourseSubjectGrade = {
  course_subject_id: string;
  /** Average of the grades, null when there is none. */
  average: number | null;
  /** How many grades the average comes from. */
  count: number;
};

export type GroupGradesResult = {
  byCourseSubject: Record<string, CourseSubjectGrade>;
  /** The average of the whole group. */
  average: number | null;
  /** How many grades the average of the group comes from. */
  count: number;
  isLoading: boolean;
};

export type TaskSubmissionSummary = {
  graded: number;
  total: number;
  /** Average of the grades that are already there. */
  average: number | null;
};

export type TaskSubmissionsResult = {
  byTask: Record<string, TaskSubmissionSummary>;
  isLoading: boolean;
};

export type ContentCountsResult = {
  byCourseSubject: Record<string, number>;
  isLoading: boolean;
};

/** One tab of the segmented toggle of a table. */
export type SegmentTab = {
  id: string;
  label: string;
  /** How many rows the tab holds. */
  count: number;
};

export type ActivityColumn = {
  /** Column label, read by screen readers. */
  header: string;
  /** Column width, as a hint for the browser. */
  width?: string;
};
