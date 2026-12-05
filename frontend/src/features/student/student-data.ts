// The data of the student views.
// The pure functions that turn what the API sends into the figures the student
// screens share: the tasks still owed, the urgency of a task, the teacher of a
// subject, the average of a period and the work already graded.

import type { AcademicPeriod } from "@/features/academics/types";
import type { GradedWork, StudentUrgency } from "@/features/student/types";
import type { StudentEvaluation } from "@/features/student/use-evaluations";
import type { MySubject } from "@/features/student/use-my-subjects";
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

/** The evaluations the student still owes: not started, or started and not sent. The ones sent,
 *  graded or expired are not owed. */
export function pendingEvaluations(evaluations: StudentEvaluation[]): StudentEvaluation[] {
  return evaluations.filter((evaluation) => {
    const attempt = evaluation.attempt;
    if (!attempt) return true;
    return attempt.status === "in_progress";
  });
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

/** The teacher of a subject: the API brings the teachers with the subjects each one teaches, so the
 *  subject is the way in. A row that cannot be matched says so. */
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

/** The average of the rows in one period: the mean of the scores of that column, since the sheet
 *  keeps the score of every period. */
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

/** The average of one subject in one period; without a period to read, the average of the whole
 *  year is the one shown. */
export function averageOfRowInPeriod(
  row: StudentGradeRow,
  periodName: string | null,
): number | null {
  if (!periodName) return row.average;
  const value = row.grades[periodName];
  return value === undefined || value === null ? row.average : value;
}

/** The period a day belongs to: the periods carry their own dates, so the work graded on a day
 *  belongs to the period that was open that day. */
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
function formatScore(score: number, digits = 1): string {
  return score.toFixed(digits).replace(".", ",");
}

/** The work graded in one period: it belongs to the period open the day it was graded. A period
 *  outside the school's cannot be told, so everything is shown. */
export function worksOfPeriod(
  works: GradedWork[],
  periods: AcademicPeriod[],
  periodName: string,
): GradedWork[] {
  if (!periods.some((period) => period.name === periodName)) return works;
  return works.filter((work) => periodOfDate(work.date, periods)?.name === periodName);
}

/** The work the student already has a grade for, from the submissions (tasks) and the attempts
 *  (evaluations); the day they were graded sets their period. */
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
      courseSubjectId: task.course_subject_id,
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
      courseSubjectId: evaluation.course_subject_id,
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

/** The pieces a note is made of: the work of the student in that subject and period. */
type WorkComposition = {
  tasks: number;
  evaluations: number;
  total: number;
};

/** Count the pieces of work that make up a note. */
export function compositionOf(works: GradedWork[]): WorkComposition {
  let tasks = 0;
  let evaluations = 0;
  for (const work of works) {
    if (work.kind === "Evaluación") evaluations += 1;
    else tasks += 1;
  }
  return { tasks, evaluations, total: tasks + evaluations };
}

/**
 * The composition of a note, written the way it is read:
 * "2 tareas · 1 evaluación".
 */
export function compositionLabel(composition: WorkComposition): string {
  if (composition.total === 0) return "Sin trabajos calificados";
  const parts: string[] = [];
  if (composition.tasks > 0) {
    parts.push(`${composition.tasks} ${composition.tasks === 1 ? "tarea" : "tareas"}`);
  }
  if (composition.evaluations > 0) {
    parts.push(
      `${composition.evaluations} ${composition.evaluations === 1 ? "evaluación" : "evaluaciones"}`,
    );
  }
  return parts.join(" · ");
}

/** The graded works grouped by the subject they belong to. */
export function worksBySubject(works: GradedWork[]): Map<string, GradedWork[]> {
  const groups = new Map<string, GradedWork[]>();
  for (const work of works) {
    const group = groups.get(work.courseSubjectId);
    if (group) group.push(work);
    else groups.set(work.courseSubjectId, [work]);
  }
  return groups;
}

/** How a note moved between the last two periods, which are the last two of the list because the
 *  periods come oldest first. */
export function trendOf(
  row: StudentGradeRow,
  periodNames: string[],
): "up" | "down" | "flat" | null {
  const values = periodNames
    .map((name) => row.grades[name])
    .filter((value): value is number => value !== null && value !== undefined);
  if (values.length < 2) return null;
  const last = values[values.length - 1];
  const previous = values[values.length - 2];
  if (last > previous) return "up";
  if (last < previous) return "down";
  return "flat";
}
