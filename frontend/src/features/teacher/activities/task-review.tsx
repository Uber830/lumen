// =============================================================================
// The review of a task.
// -----------------------------------------------------------------------------
// The teacher reads the delivery of each student: what they wrote, the
// file they sent, and the grade it carries or does not carry yet.
//
// The consignas and the criteria of the task are at the top, folded:
// the teacher needs them to grade, but not before. Under the sheet, the
// material the teacher attached to the task, because that is the paper
// the student worked from.
//
// The foot of the sheet is where the work becomes a grade: "Calificar
// a {estudiante}" opens the note and the comment, and saves them.
// =============================================================================

import { AlertTriangle, Check, FileText, Pencil } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Callout, Chip } from "@/components/ui-kit";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import { FileAttachment } from "@/features/files/file-attachment";
import { ReviewSheet } from "@/features/teacher/activities/review-sheet";
import { REVIEW_STATE_LABEL } from "@/features/teacher/activities/review-state";
import { useCourseRoster } from "@/features/teacher/use-course-roster";
import { useTaskDeliveries } from "@/features/teacher/use-review";
import { useGradeSubmission } from "@/lib/storage/hooks";
import { cn } from "@/lib/utils";

export function TaskReview({
  open,
  onClose,
  taskId,
  taskTitle,
  maxScore,
  attachmentPath,
  attachmentName,
  attachmentType,
  courseId,
  courseLabel,
  schoolId,
  description,
}: {
  open: boolean;
  onClose: () => void;
  taskId: string;
  taskTitle: string;
  /** The points of the task, when it is graded with points. */
  maxScore: number | null;
  /** The file the teacher attached to the task. */
  attachmentPath: string | null;
  attachmentName: string | null;
  attachmentType: string | null;
  courseId: string;
  courseLabel: string;
  schoolId: string;
  /** The consignas and the criteria of the task. */
  description: string | null;
}) {
  const deliveries = useTaskDeliveries(open ? taskId : null);
  const roster = useCourseRoster(schoolId, courseId);
  const gradeSubmission = useGradeSubmission();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [grading, setGrading] = useState(false);
  const [grade, setGrade] = useState("");
  const [feedback, setFeedback] = useState("");
  const [gradeError, setGradeError] = useState<string | null>(null);

  const students = useMemo(() => {
    const names = new Map(roster.students.map((student) => [student.studentId, student.name]));
    return (deliveries.data ?? [])
      .filter((delivery) => names.has(delivery.student_id))
      .map((delivery) => {
        const graded = delivery.status === "graded" || delivery.grade !== null;
        return {
          id: delivery.student_id,
          name: names.get(delivery.student_id) ?? "Estudiante",
          state: graded ? ("graded" as const) : ("pending" as const),
          detail: delivery.grade !== null ? delivery.grade : undefined,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [deliveries.data, roster.students]);

  // The student on the sheet: the one the teacher picked, or, while the
  // teacher has not picked anyone, the first one with work waiting.
  const studentId = useMemo(() => {
    if (selectedId && students.some((student) => student.id === selectedId)) return selectedId;
    const first = students.find((student) => student.state === "pending") ?? students[0];
    return first?.id ?? null;
  }, [selectedId, students]);

  const delivery = (deliveries.data ?? []).find((item) => item.student_id === studentId) ?? null;
  const withoutDelivery = Math.max(0, roster.students.length - students.length);
  const alreadyGraded = delivery?.status === "graded" || delivery?.grade !== null;
  const student = students.find((item) => item.id === studentId) ?? null;

  /** Open the note of the student that is being read. */
  function openGrade() {
    if (!delivery) return;
    setGrade(delivery.grade !== null ? String(delivery.grade) : "");
    setFeedback(delivery.feedback ?? "");
    setGradeError(null);
    setGrading(true);
  }

  /** Save the note and the comment of the delivery. */
  async function saveGrade() {
    if (!delivery) return;
    const parsed = Number(grade.trim().replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < 0) {
      // The teacher is told why nothing happened: a note that is not
      // a number cannot be saved, and silence would look like a bug.
      setGradeError("La nota tiene que ser un número mayor o igual a cero.");
      return;
    }
    setGradeError(null);

    try {
      await gradeSubmission.mutateAsync({
        submissionId: delivery.id,
        taskId,
        grade: parsed,
        feedback: feedback.trim() || null,
      });
    } catch {
      setGradeError("No se pudo guardar la nota. Intenta de nuevo.");
      return;
    }
    setGrading(false);
    // The sheet stays on the student that was just graded: the teacher
    // reads the note they gave before moving on to the next one.
    setSelectedId(delivery.student_id);
  }

  return (
    <>
      <ReviewSheet
        open={open}
        onClose={onClose}
        title={taskTitle}
        kind="Tarea"
        state={
          students.length === 0
            ? "Sin entregas"
            : students.some((item) => item.state === "pending")
              ? REVIEW_STATE_LABEL.pending
              : REVIEW_STATE_LABEL.graded
        }
        courseLabel={courseLabel}
        students={students}
        currentId={studentId}
        onSelectStudent={setSelectedId}
        consignas={
          description ? (
            <Callout tone="info" icon={FileText}>
              {description}
            </Callout>
          ) : null
        }
        sheetNote={
          <>
            <span className="font-mono text-[10.8px] uppercase tracking-[0.16em] text-muted-foreground">
              La entrega
            </span>
            <span className="text-[12.4px] text-muted-foreground">
              {student ? `${student.name} · ${courseLabel}` : "Sin estudiante"}
            </span>
          </>
        }
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cerrar
            </Button>
            {delivery ? (
              <Button
                variant={alreadyGraded ? "outline" : "primary"}
                icon={alreadyGraded ? Pencil : Check}
                onClick={openGrade}
              >
                {alreadyGraded
                  ? `Editar la nota de ${student?.name ?? "el estudiante"}`
                  : `Calificar a ${student?.name ?? "el estudiante"}`}
              </Button>
            ) : (
              <Button variant="outline" icon={AlertTriangle} disabled>
                Este estudiante no entregó
              </Button>
            )}
          </>
        }
      >
        {students.length === 0 ? (
          <p className="py-4 text-center text-[13px] text-muted-foreground">
            Todavía nadie entregó esta tarea
            {withoutDelivery > 0 ? ` · ${withoutDelivery} sin entregar` : ""}.
          </p>
        ) : delivery ? (
          <div className="space-y-3">
            <p className="flex flex-wrap items-center gap-2 text-[12.4px] text-muted-foreground">
              <Chip tone={delivery.status === "graded" ? "ok" : "warn"}>
                {delivery.status === "graded" ? "Calificada" : "Por calificar"}
              </Chip>
              {delivery.submitted_at ? (
                <span>
                  Entregó el {new Date(delivery.submitted_at).toLocaleDateString("es-CO")}
                </span>
              ) : (
                <span>Sin entregar</span>
              )}
              {delivery.grade !== null ? (
                <span>
                  · Calificación{" "}
                  <b className="font-medium text-foreground">
                    {delivery.grade}
                    {maxScore ? ` de ${maxScore}` : ""}
                  </b>
                </span>
              ) : (
                <span>· Sin calificar</span>
              )}
            </p>

            {delivery.body ? (
              <div
                className={cn(
                  "rounded-idx border px-3 py-2",
                  delivery.grade === null ? "border-border" : "border-success/30 bg-success-soft",
                )}
              >
                <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
                  Lo que entregó
                </p>
                <p className="whitespace-pre-line text-[13.2px]">{delivery.body}</p>
              </div>
            ) : null}

            {delivery.file_path ? (
              <div>
                <p className="mb-1.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
                  Archivos entregados
                </p>
                <FileAttachment path={delivery.file_path} detail="entregado por el estudiante" />
              </div>
            ) : null}

            {!delivery.body && !delivery.file_path ? (
              <p className="py-3 text-center text-[13px] text-muted-foreground">
                Sin entrega todavía.
              </p>
            ) : null}

            {delivery.feedback ? (
              <div className="rounded-idx border border-border bg-muted/30 px-3 py-2">
                <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
                  Comentario del docente
                </p>
                <p className="text-[13.2px]">{delivery.feedback}</p>
              </div>
            ) : null}

            {/* El material que el docente le dio al curso. */}
            {attachmentPath ? (
              <div className="rounded-idx border border-border bg-muted/30 p-3">
                <p className="mb-2 flex items-center gap-2 text-[12.2px] font-medium text-foreground/80">
                  <FileText className="size-[14px]" strokeWidth={1.9} aria-hidden />
                  Material que le entregaste
                </p>
                <FileAttachment
                  path={attachmentPath}
                  name={attachmentName}
                  type={attachmentType}
                  detail="adjunto por el docente · lo ve todo el curso"
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </ReviewSheet>

      {/* La nota: el número y el comentario del docente. */}
      <Dialog open={grading} onOpenChange={setGrading}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {alreadyGraded ? "Editar la nota de" : "Calificar a"}{" "}
              {student?.name ?? "el estudiante"}
            </DialogTitle>
            <DialogDescription>
              {maxScore
                ? `La tarea vale ${maxScore} ${maxScore === 1 ? "punto" : "puntos"}.`
                : "La nota se registra como un número."}{" "}
              El comentario lo lee el estudiante junto a su entrega.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <label className="grid gap-1.5">
              <span className="font-mono text-[10.8px] uppercase tracking-[0.14em] text-muted-foreground">
                Calificación
              </span>
              <TextInput
                id="nota"
                type="number"
                min={0}
                max={maxScore ?? undefined}
                step="0.5"
                value={grade}
                onChange={(event) => {
                  setGrade(event.target.value);
                  setGradeError(null);
                }}
                placeholder={maxScore ? `0 a ${maxScore}` : "La nota"}
                className="max-w-[160px]"
              />
            </label>

            <label className="grid gap-1.5">
              <span className="font-mono text-[10.8px] uppercase tracking-[0.14em] text-muted-foreground">
                Comentario
              </span>
              <TextArea
                id="comentario"
                rows={4}
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                placeholder="Qué salió bien y qué se puede mejorar"
              />
            </label>
          </div>

          {gradeError ? (
            <Callout tone="danger" icon={AlertTriangle}>
              {gradeError}
            </Callout>
          ) : null}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setGrading(false)}>
              Cancelar
            </Button>
            <Button
              icon={Check}
              onClick={() => void saveGrade()}
              disabled={gradeSubmission.isPending || grade.trim() === ""}
            >
              Guardar la nota
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
