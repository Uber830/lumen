// =============================================================================
// The data of the student views.
// -----------------------------------------------------------------------------
// The screens of the student read the same things in different ways: the
// tasks that are still owed, the urgency of a task, the teacher of a
// subject, the average of a period and the work that was already graded.
//
// These are the pure functions that turn what the API sends into those
// figures. They live here so the screens of the student agree on them.
// =============================================================================

import type { AcademicPeriod } from "@/features/academics/types";
import type { StudentEvaluation } from "@/features/student/use-evaluations";
import type { MySubject } from "@/features/student/use-my-subjects";
import type { GradedWork, StudentUrgency } from "@/features/student/types";
import type { StudentTeacher } from "@/lib/api/types";
import type { StudentGradeRow } from "@/lib/grades/types";
import type { TaskSubmission, TaskSummary } from "@/lib/storage/types";

/** A day, at midnight: the unit the urgencies are counted in. */
function startOfDay(value: Date): number {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
}

/** The tasks the student already handed in. */
export function deliveredTaskIds(submissions: TaskSubmission[]): Set<string> {
  return new Set(
    submissions.filter((submission) => submission.status !== "draft").map((s) => s.task_id),
  );
}

/** The tasks the student still owes, the soonest first. */
export function pendingTasks(tasks: TaskSummary[], submissions: TaskSubmission[]): TaskSummary[] {
  const delivered = deliveredTaskIds(submissions);
  return tasks
    .filter((task) => !delivered.has(task.id))
    .sort((a, b) => dueValue(a.due_at) - dueValue(b.due_at));
}

/** The order of the tasks without a due date: they go last. */
function dueValue(dueAt: string | null): number {
  if (!dueAt) return Number.POSITIVE_INFINITY;
  const time = new Date(dueAt).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

/** How urgent a task is, in the words the reader knows. */
export function urgencyOf(dueAt: string | null, now: Date = new Date()): StudentUrgency {
  if (!dueAt) return { label: "Sin fecha", tone: "muted" };
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return { label: "Sin fecha", tone: "muted" };

  const days = Math.round((startOfDay(due) - startOfDay(now)) / 86_400_000);
  if (days < 0) return { label: "Vencida", tone: "danger" };
  if (days === 0) return { label: "Vence hoy", tone: "danger" };
  if (days === 1) return { label: "Mañana", tone: "warn" };
  return { label: "Pendiente", tone: "muted" };
}

/**
 * The teacher of a subject.
 *
 * The API brings the teachers of the student with the subjects each one
 * teaches, so the subject is the way into the teacher. When the subject
 * cannot be matched, the row says so.
 */
export function teacherOfSubject(
  teachers: StudentTeacher[],
  subjectName: string | null | undefined,
): StudentTeacher | null {
  if (!subjectName) return null;
  return teachers.find((teacher) => teacher.subjects.includes(subjectName)) ?? null;
}

/** The name of the period the school is in, when it says which one it is. */
export function currentPeriodName(periods: AcademicPeriod[]): string | null {
  return periods.find((period) => period.is_current)?.name ?? null;
}

/**
 * The average of the rows in one period.
 *
 * The sheet of the student keeps the score of every period, so the
 * average of the period is the mean of the scores of that column.
 */
export function averageOfPeriod(rows: StudentGradeRow[], periodName: string): number | null {
  const values = rows
    .map((row) => row.grades[periodName])
    .filter((value): value is number => value !== null && value !== undefined);
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

/** The average of the year: the mean of the averages of the subjects. */
export function yearAverage(rows: StudentGradeRow[]): number | null {
  const values = rows
    .map((row) => row.average)
    .filter((value): value is number => value !== null && value !== undefined);
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

/**
 * The average of one subject in one period.
 *
 * Without a period to read, the average of the whole year is the one
 * that is shown.
 */
export function averageOfRowInPeriod(
  row: StudentGradeRow,
  periodName: string | null,
): number | null {
  if (!periodName) return row.average;
  const value = row.grades[periodName];
  return value === undefined || value === null ? row.average : value;
}

/**
 * The period a day belongs to.
 *
 * The periods carry their own dates, so the work that was graded on a
 * day belongs to the period that was open that day.
 */
export function periodOfDate(
  date: string | null,
  periods: AcademicPeriod[],
): AcademicPeriod | null {
  if (!date) return null;
  const moment = new Date(date);
  if (Number.isNaN(moment.getTime())) return null;

  for (const period of periods) {
    const start = new Date(period.start_date);
    // A period that ends on a day lasts until the end of that day.
    const end = /T/.test(period.end_date)
      ? new Date(period.end_date)
      : new Date(`${period.end_date}T23:59:59.999Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    if (moment >= start && moment <= end) return period;
  }
  return null;
}

/** The score of a task, written the way it is read. */
export function formatScore(score: number, digits = 1): string {
  return score.toFixed(digits).replace(".", ",");
}

/**
 * The work that was graded in one period.
 *
 * The periods carry their own dates, so the work belongs to the period
 * that was open the day it was graded. When the period is not one of
 * the school's, there is no way to tell: everything is shown.
 */
export function worksOfPeriod(
  works: GradedWork[],
  periods: AcademicPeriod[],
  periodName: string,
): GradedWork[] {
  if (!periods.some((period) => period.name === periodName)) return works;
  return works.filter((work) => periodOfDate(work.date, periods)?.name === periodName);
}

/**
 * The work the student already has a grade for.
 *
 * The graded tasks come from the submissions of the student; the graded
 * evaluations come from their own attempts. Both carry the day they were
 * graded, which is what says which period they belong to.
 */
export function gradedWorks(args: {
  tasks: TaskSummary[];
  submissions: TaskSubmission[];
  evaluations: StudentEvaluation[];
  subjects: MySubject[];
  teachers: StudentTeacher[];
}): GradedWork[] {
  const { tasks, submissions, evaluations, subjects, teachers } = args;

  const subjectNameOf = (courseSubjectId: string): string =>
    subjects.find((subject) => subject.id === courseSubjectId)?.subject_name ?? "Materia";

  const works: GradedWork[] = [];

  for (const submission of submissions) {
    if (submission.grade === null || submission.grade === undefined) continue;
    const task = tasks.find((row) => row.id === submission.task_id);
    if (!task) continue;

    const subject = subjectNameOf(task.course_subject_id);
    const teacher = teacherOfSubject(teachers, subject);
    works.push({
      id: submission.id,
      title: task.title,
      subject,
      kind: "Tarea",
      teacher: teacher?.full_name ?? null,
      date: submission.graded_at ?? submission.submitted_at,
      score: formatScore(Number(submission.grade)),
    });
  }

  for (const evaluation of evaluations) {
    const attempt = evaluation.attempt;
    if (!attempt || attempt.score === null) continue;

    const subject = subjectNameOf(evaluation.course_subject_id);
    const teacher = teacherOfSubject(teachers, subject);
    const max = attempt.max_score !== null ? Number(attempt.max_score) : null;
    works.push({
      id: attempt.id,
      title: evaluation.title,
      subject,
      kind: "Evaluación",
      teacher: teacher?.full_name ?? null,
      date: attempt.graded_at ?? attempt.submitted_at,
      score:
        max !== null
          ? `${formatScore(Number(attempt.score))} / ${formatScore(max)}`
          : formatScore(Number(attempt.score)),
    });
  }

  return works.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
}
