// =============================================================================
// Teacher-feature view types.
// -----------------------------------------------------------------------------
// Derived/combined shapes used by the teacher hooks (not raw API
// entities): the teacher's own course subjects and a course roster.
//
// The evaluations live here too: the raw shapes of the API are read from
// `@/lib/api/types` (the student module already consumes them) and the
// views of the teacher — the evaluation with its numbers, the draft of a
// question — are defined here.
// =============================================================================

import type { CourseSubjectSummary } from "@/features/academics/types";
import type { Evaluation, EvaluationKind } from "@/lib/api/types";

/** One course subject the teacher is assigned to, with display names. */
export type MyCourseSubject = CourseSubjectSummary & {
  /** The id of the teacher_assignment that links me to this course subject. */
  assignment_id: string;
  /** Students enrolled in this course subject's course (from CourseSummary). */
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

// --- Evaluations ----------------------------------------------------------
// The evaluation of the teacher with the numbers the list shows. The
// state of the evaluation is derived from its attempts: an attempt
// that is not graded yet is work that waits.

/** One evaluation of the teacher, with the names and the numbers. */
export type TeacherEvaluation = Evaluation & {
  course_name: string;
  subject_name: string;
  /** How many students have attempted the evaluation. */
  attempts: number;
  /** How many of those attempts are already graded. */
  graded_attempts: number;
  /** How many of those attempts still wait for the teacher. */
  pending_attempts: number;
  /** How many questions the evaluation has. */
  questions: number;
};

export type TeacherEvaluationsResult = {
  items: TeacherEvaluation[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
};

/**
 * The correct answer of a question.
 *
 * The API takes exactly one of the four shapes, so the kind of the
 * question decides which one is sent.
 */
export type EvaluationAnswerDraft = {
  closed_answer?: number | null;
  closed_boolean?: boolean | null;
  model_answer?: string | null;
  /** The options that are right, for a question with several correct answers. */
  closed_options?: number[] | null;
  /** Why the correct answer is the correct one, in the words of the teacher. */
  explanation?: string | null;
};

/** One question of an evaluation that is being written. */
export type EvaluationQuestionDraft = {
  kind: EvaluationKind;
  prompt: string;
  /** The options of a multiple-choice question. */
  options?: string[] | null;
  points: number;
  /** The correct answer: the index of the option, true/false or the text. */
  answer: EvaluationAnswerDraft;
};

/** What the teacher writes when it creates an evaluation. */
export type CreateEvaluationInput = {
  title: string;
  course_subject_id: string;
  description?: string | null;
  due_at?: string | null;
  duration_minutes?: number | null;
  is_published?: boolean;
  questions: EvaluationQuestionDraft[];
};

// --- Grades of the group --------------------------------------------------

/** The grades of one course subject in the current period. */
export type CourseSubjectGrade = {
  course_subject_id: string;
  /** The average of the grades, or null when there is none. */
  average: number | null;
  /** How many grades the average comes from. */
  count: number;
};

export type GroupGradesResult = {
  /** The average of every course subject, by id. */
  byCourseSubject: Record<string, CourseSubjectGrade>;
  /** The average of the whole group. */
  average: number | null;
  /** How many grades the average of the group comes from. */
  count: number;
  isLoading: boolean;
};

// --- Submissions of a task ------------------------------------------------

/** What the submissions of a task say about its grades. */
export type TaskSubmissionSummary = {
  /** How many submissions already have a grade. */
  graded: number;
  /** How many submissions the task has. */
  total: number;
  /** The average of the grades that are already there. */
  average: number | null;
};

export type TaskSubmissionsResult = {
  /** The summary of each task, by id. */
  byTask: Record<string, TaskSubmissionSummary>;
  isLoading: boolean;
};

// --- Material of a course subject ----------------------------------------

export type ContentCountsResult = {
  /** How many content items each course subject has, by id. */
  byCourseSubject: Record<string, number>;
  isLoading: boolean;
};

// --- The shared pieces of the tables of the teacher ------------------------

/** One tab of the segmented toggle of a table. */
export type SegmentTab = {
  id: string;
  label: string;
  /** How many rows the tab holds. */
  count: number;
};

/** One column of a table of activities. */
export type ActivityColumn = {
  /** The label of the column, the one the screen reader reads. */
  header: string;
  /** The width of the column, as a hint for the browser. */
  width?: string;
};
