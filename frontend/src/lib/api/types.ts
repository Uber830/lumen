// Cross-cutting API types: auth and shared enums.
// Auth session shapes and the enums several modules share; they mirror what the backend returns.
// Entity types live with their module (`@/lib/*/types`, `@/features/academics/types`);
// `/openapi.json` is the reference when a response changes.

// --- Shared enums ----------------------------------------------------------
// Used by more than one module, so they live here rather than in any
// single module's types.

import type { SchoolBranding } from "@/lib/school/types";

export type SchoolRole = "school_admin" | "teacher" | "student";
/** The rank of a school administrator: principal or secundario. */
type SchoolAdminRole = "principal" | "secundario";
export type AcademicPeriodModality = "bimestre" | "trimestre" | "semestre" | "anual";
export type EnrollmentStatus = "active" | "withdrawn" | "completed";
export type ContentKind = "document" | "video" | "link" | "text";
export type TaskSubmissionStatus = "draft" | "submitted" | "graded" | "returned";
export type EvaluationKind = "multiple_choice" | "multiple" | "true_false" | "open";
type EvaluationAttemptStatus = "in_progress" | "submitted" | "graded" | "expired";

// --- Auth ------------------------------------------------------------------
// The session/token shapes the auth flow and the SSR session loader use
// across the whole app.

type TokenPair = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_at: string;
  expires_in: number;
};

type MembershipInfo = {
  id: string;
  school_id: string;
  role: SchoolRole;
  /** The rank of an administrator: principal or secundario. */
  admin_role: SchoolAdminRole | null;
  is_primary: boolean;
  joined_at: string;
};

type ProfileInfo = {
  id: string;
  full_name: string;
  given_name: string | null;
  family_name: string | null;
  phone: string | null;
  locale: string;
  avatar_url: string | null;
};

export type SessionInfo = {
  user: { id: string; email: string | null };
  profile: ProfileInfo | null;
  memberships: MembershipInfo[];
  platform_role: "platform_admin" | null;
  primary_school_id: string | null;
  // The branding of the primary school. It travels with the session so
  // the app paints itself with the school's colour and logo on the
  // first frame.
  school: SchoolBranding | null;
  /** The permissions of the caller in its school. The frontend does not decide what the rank
   *  may do: it receives the list and shows or disables from it. */
  permissions: string[];
  /** The academic period the school is in, shown in the top bar. */
  current_period: string | null;
};

export type AuthResponse = {
  tokens: TokenPair;
  session: SessionInfo;
};

// --- Evaluations -----------------------------------------------------------
// Not yet consumed by any hook/view. Kept here as the backend contract
// reference; move to an `evaluations` module when its hooks are built,
// following the per-module types pattern.

export type Evaluation = {
  id: string;
  school_id: string;
  course_subject_id: string;
  posted_by: string;
  title: string;
  description: string | null;
  duration_minutes: number | null;
  due_at: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

export type EvaluationQuestion = {
  id: string;
  school_id: string;
  evaluation_id: string;
  position: number;
  kind: EvaluationKind;
  prompt: string;
  options: string[] | null;
  points: string;
  created_at: string;
  updated_at: string;
};

export type EvaluationAnswerKey = {
  id: string;
  school_id: string;
  evaluation_id: string;
  question_id: string;
  closed_answer: number | null;
  closed_boolean: boolean | null;
  model_answer: string | null;
  /** The options that are right, for a question with several correct answers. */
  closed_options: number[] | null;
  /** Why the correct answer is the correct one, in the words of the teacher. */
  explanation: string | null;
  points: string;
  created_at: string;
  updated_at: string;
};

export type EvaluationAttempt = {
  id: string;
  school_id: string;
  evaluation_id: string;
  student_id: string;
  status: EvaluationAttemptStatus;
  started_at: string;
  submitted_at: string | null;
  graded_at: string | null;
  score: string | null;
  max_score: string | null;
  created_at: string;
  updated_at: string;
};

export type EvaluationAnswer = {
  id: string;
  school_id: string;
  attempt_id: string;
  question_id: string;
  closed_answer: number | null;
  closed_boolean: boolean | null;
  text_answer: string | null;
  /** The options the student marked, for a question with several correct answers. */
  closed_options: number[] | null;
  points_awarded: string | null;
  graded_by: string | null;
  graded_at: string | null;
  feedback: string | null;
  created_at: string;
  updated_at: string;
};

export type IcfesSimulation = {
  id: string;
  school_id: string;
  course_subject_id: string;
  posted_by: string;
  title: string;
  description: string | null;
  duration_minutes: number | null;
  available_from: string | null;
  available_until: string | null;
  is_published: boolean;
  randomize_questions: boolean;
  randomize_options: boolean;
  created_at: string;
  updated_at: string;
  question_count: number;
};

/** A question of an ICFES attempt, as the student receives it. */
export type IcfesAttemptQuestion = {
  id: string;
  area: string;
  prompt: string;
  reading: string | null;
  options: string[];
  points: number;
};

/** The payload the backend returns when an ICFES attempt starts. */
export type IcfesAttemptStart = {
  attempt_id: string;
  simulation_id: string;
  questions: IcfesAttemptQuestion[];
};

/** The score of one area of an ICFES attempt. */
type IcfesAreaScore = {
  area: string;
  correct: number;
  total: number;
  percent: number;
};

/** The score of an ICFES attempt, calculated by the backend. */
export type IcfesAttemptScore = {
  attempt_id: string;
  global_score: number;
  max_score: number;
  percent: number;
  puntaje_global: number;
  by_area: IcfesAreaScore[];
  correct_count: number;
  question_count: number;
};

// --- Chat ------------------------------------------------------------------

export type ChatConversation = {
  id: string;
  school_id: string;
  created_by: string;
  title: string | null;
  kind: "direct" | "group";
  created_at: string;
  updated_at: string;
};

// --- Notifications ---------------------------------------------------------

export type NotificationKind =
  | "task_assigned"
  | "task_submitted"
  | "task_graded"
  | "content_published"
  | "chat_message"
  | "support_case_opened"
  | "support_case_replied";

export type Notification = {
  id: string;
  school_id: string;
  kind: NotificationKind;
  title: string;
  body: string | null;
  link: string | null;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
  updated_at: string;
};

export type UnreadCount = {
  unread: number;
};

type NotificationPreference = {
  kind: NotificationKind;
  in_app: boolean;
  email: boolean;
};

export type NotificationPreferences = {
  preferences: NotificationPreference[];
}; // --- Student helpers --------------------------------------------------------

/** A teacher of one of the student's own courses. */
export type StudentTeacher = {
  user_id: string;
  full_name: string;
  email: string | null;
  subjects: string[];
};
