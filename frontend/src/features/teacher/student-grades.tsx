// =============================================================================
// The notes of one student.
// -----------------------------------------------------------------------------
// The grid of a course subject says how many activities each student has
// graded and what their average is. This sheet says the other half of the
// story: which notes those are, and where each one comes from.
//
// Every note of the student is a line: the activity it comes from (a task
// or an evaluation), the date it was delivered, what the student got and
// what the activity was worth. The note of the period is at the foot: it
// is the one the teacher records and publishes.
// =============================================================================

import { BarChart3, ClipboardList, FileCheck2 } from "lucide-react";

import { Chip } from "@/components/ui-kit";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import type { EvaluationAttempt } from "@/lib/api/types";
import type { Task, TaskSubmission } from "@/lib/storage/types";

/** One note of a student, with the activity it comes from. */
type StudentGradeLine = {
  id: string;
  /** The name of the activity the note comes from. */
  title: string;
  /** What kind of activity it is: a task or an evaluation. */
  kind: "task" | "evaluation";
  /** The date the student delivered it. */
  deliveredAt: string | null;
  /** What the student got. */
  score: number | null;
  /** What the activity was worth. */
  max: number | null;
  /** What the teacher wrote when they graded it. */
  feedback: string | null;
};

/** The date of a delivery, as the sheet shows it. */
function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("es-CO");
}

/** A note with the comma of the language. */
function scoreLabel(score: number | null, max: number | null): string {
  if (score === null) return "Sin nota";
  const scoreText = score.toFixed(1).replace(".", ",");
  if (max === null || max <= 0) return scoreText;
  return `${scoreText} / ${max.toFixed(1).replace(".", ",")}`;
}

export function StudentGrades({
  open,
  onClose,
  studentId,
  studentName,
  courseLabel,
  periodName,
  tasks,
  submissions,
  attempts,
  evaluations,
  periodGrade,
}: {
  open: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  /** The course subject the notes belong to. */
  courseLabel: string;
  /** The period the grade of the grid belongs to. */
  periodName: string;
  tasks: Task[];
  submissions: TaskSubmission[];
  attempts: EvaluationAttempt[];
  evaluations: Array<{ id: string; title: string }>;
  /** The note of the period that the teacher records. */
  periodGrade: string | null;
}) {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const evaluationById = new Map(evaluations.map((evaluation) => [evaluation.id, evaluation]));

  // Every note of the student, the tasks and the evaluations apart.
  const taskLines: StudentGradeLine[] = submissions
    .filter((submission) => submission.student_id === studentId)
    .map((submission) => {
      const task = taskById.get(submission.task_id);
      return {
        id: submission.id,
        title: task?.title ?? "Tarea",
        kind: "task" as const,
        deliveredAt: submission.submitted_at,
        score: submission.grade !== null ? Number(submission.grade) : null,
        max: task?.max_score ? Number(task.max_score) : null,
        feedback: submission.feedback,
      };
    })
    .sort((a, b) => (a.deliveredAt ?? "").localeCompare(b.deliveredAt ?? ""));

  const evaluationLines: StudentGradeLine[] = attempts
    .filter((attempt) => attempt.student_id === studentId)
    .map((attempt) => {
      const evaluation = evaluationById.get(attempt.evaluation_id);
      return {
        id: attempt.id,
        title: evaluation?.title ?? "Evaluación",
        kind: "evaluation" as const,
        deliveredAt: attempt.submitted_at,
        score: attempt.score !== null ? Number(attempt.score) : null,
        max: attempt.max_score !== null ? Number(attempt.max_score) : null,
        feedback: null,
      };
    })
    .sort((a, b) => (a.deliveredAt ?? "").localeCompare(b.deliveredAt ?? ""));

  // The average of what has been graded: the same one the grid shows.
  const graded = [...taskLines, ...evaluationLines].filter(
    (line) => line.score !== null && line.max !== null && line.max > 0,
  );
  const average =
    graded.length > 0
      ? (graded.reduce((sum, line) => sum + (line.score ?? 0) / (line.max ?? 1), 0) /
          graded.length) *
        5
      : null;

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Notas de {studentName}</DialogTitle>
          <DialogDescription>
            {courseLabel} · {periodName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <GradeSection
            icon={ClipboardList}
            title="Tareas"
            lines={taskLines}
            empty="No entregó ninguna tarea de esta materia."
          />
          <GradeSection
            icon={FileCheck2}
            title="Evaluaciones"
            lines={evaluationLines}
            empty="No respondió ninguna evaluación de esta materia."
          />

          <div className="rounded-idx border border-border bg-muted/30 px-[18px] py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[13px] font-medium">
                <BarChart3 className="size-4 text-primary" strokeWidth={1.9} aria-hidden />
                Nota del periodo
              </span>
              <span className="font-mono text-[13px]">
                {periodGrade !== null ? periodGrade.replace(".", ",") : "Sin nota"}
              </span>
            </div>
            <p className="mt-1 text-[12.4px] text-muted-foreground">
              Promedio de lo calificado:{" "}
              <b className="font-mono font-medium text-foreground">
                {average === null ? "—" : average.toFixed(1).replace(".", ",")}
              </b>
              . La nota del periodo la registrás en la grilla.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Chip tone="muted">
            {graded.length} {graded.length === 1 ? "nota" : "notas"} ya calificadas
          </Chip>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** One group of notes: the tasks, or the evaluations. */
function GradeSection({
  icon: Icon,
  title,
  lines,
  empty,
}: {
  icon: typeof ClipboardList;
  title: string;
  lines: StudentGradeLine[];
  empty: string;
}) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 font-mono text-[10.8px] uppercase tracking-[0.16em] text-muted-foreground">
        <Icon className="size-3.5" strokeWidth={1.9} aria-hidden />
        {title}
      </h3>

      {lines.length === 0 ? (
        <p className="rounded-idx border border-dashed border-border px-3 py-2.5 text-[12.6px] text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-idx border border-border">
          {lines.map((line) => (
            <li key={line.id} className="px-3 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-[13.2px] font-medium">{line.title}</span>
                <span className="font-mono text-[12.6px]">{scoreLabel(line.score, line.max)}</span>
              </div>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                {line.deliveredAt
                  ? `Entregó el ${formatDate(line.deliveredAt)}`
                  : "Sin entrega registrada"}
              </p>
              {line.feedback ? (
                <p className="mt-1 border-l-2 border-border pl-2 text-[12.4px] text-muted-foreground">
                  {line.feedback}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
