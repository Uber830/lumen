// =============================================================================
// The types of the student views.
// -----------------------------------------------------------------------------
// The shapes the screens of the student share: the urgency of a task, the
// graded work of a period and the row of the list of subjects.
//
// The hooks keep their own entity types where they live; this file holds
// the ones that are the business of the views.
// =============================================================================

/** How urgent a task is, in the words the reader knows. */
export type StudentUrgency = {
  label: string;
  tone: "danger" | "warn" | "muted";
};

/** The kind of the piece of work the student owes. */
export type StudentWorkKind = "Tarea" | "Evaluación";

/** A piece of work that already has a grade. */
export type GradedWork = {
  id: string;
  /** The name of the task or of the evaluation. */
  title: string;
  /** The subject it belongs to. */
  subject: string;
  /** The course subject it belongs to: the way to group the notes. */
  courseSubjectId: string;
  kind: StudentWorkKind;
  /** The teacher who graded it, when the student knows the teacher. */
  teacher: string | null;
  /** The day it was graded, as the API sends it. */
  date: string | null;
  /** The score, already written the way it is read. */
  score: string;
};

/** One subject of the student, with the figures the table shows. */
export type SubjectOverview = {
  id: string;
  /** The course the subject is offered in. */
  course_id: string;
  subject_name: string;
  course_name: string;
  subject_area: string | null;
  /** The teacher of the subject, when it could be matched. */
  teacher: string | null;
  /** The average of the current period, or null when there is none. */
  average: number | null;
  /** The tasks of the subject the student still owes. */
  pendingTasks: number;
  /** The evaluations of the subject the student still owes. */
  pendingEvaluations: number;
};

/** A row of the list of tasks: a work the student hands in with a file. */
export type StudentTaskRow = {
  id: string;
  title: string;
  /** The subject the task belongs to, with its course. */
  subject: string;
  /** The course subject it was posted to. */
  courseSubjectId: string;
  dueAt: string | null;
  /** Whether the student already handed it in. */
  delivered: boolean;
  /** Whether the delivery carries a file. */
  hasFile: boolean;
  /** The state of the delivery, in the words the reader knows. */
  statusLabel: string;
  statusTone: "ok" | "warn" | "danger" | "info" | "muted";
};
