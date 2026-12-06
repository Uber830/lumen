// The shapes the student screens share; the hooks keep their own entity types.

export type StudentUrgency = {
  label: string;
  tone: "danger" | "warn" | "muted";
};

type StudentWorkKind = "Tarea" | "Evaluación";

export type GradedWork = {
  id: string;
  title: string;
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

export type SubjectOverview = {
  id: string;
  course_id: string;
  subject_name: string;
  course_name: string;
  subject_area: string | null;
  /** The teacher of the subject, when it could be matched. */
  teacher: string | null;
  /** The average of the current period, or null when there is none. */
  average: number | null;
  pendingTasks: number;
  pendingEvaluations: number;
};

export type StudentTaskRow = {
  id: string;
  title: string;
  subject: string;
  courseSubjectId: string;
  dueAt: string | null;
  delivered: boolean;
  hasFile: boolean;
  statusLabel: string;
  statusTone: "ok" | "warn" | "danger" | "info" | "muted";
};
