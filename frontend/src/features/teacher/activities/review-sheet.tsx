// =============================================================================
// The review sheet of an activity.
// -----------------------------------------------------------------------------
// The teacher opens a task or an evaluation and reads it student by
// student: what each one answered, what the truth was and what is still
// missing.
//
// The frame is the same for the two: the students of the course with
// their state, the student that is being read, and the sheet with the
// work itself. The two bodies are different, so they live in their own
// files.
// =============================================================================

import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import type { ReactNode } from "react";

import { Chip } from "@/components/ui-kit";
import { Button } from "@/components/ui-kit";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import type { ReviewState } from "@/features/teacher/activities/review-state";
import { cn } from "@/lib/utils";

/** One student of the activity that is being reviewed. */
export type ReviewStudent = {
  id: string;
  name: string;
  state: ReviewState;
  /** What is known of their work: the note, or that they did not deliver. */
  detail?: string;
};

/** The tone of the state of the activity, for the chip of the head. */
function stateTone(state: string): "ok" | "warn" | "muted" {
  if (state === "Calificada") return "ok";
  if (state === "Por calificar") return "warn";
  return "muted";
}

/**
 * The frame of the review.
 *
 * It carries the students of the course with their state, the one that
 * is being read, and the body of the review.
 */
export function ReviewSheet({
  open,
  onClose,
  title,
  kind,
  state,
  courseLabel,
  students,
  currentId,
  onSelectStudent,
  consignas,
  sheetNote,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  /** The name of the activity that is being reviewed. */
  title: string;
  /** "Tarea" or "Evaluación". */
  kind: string;
  /** The state of the activity: "Por calificar" or "Calificada". */
  state: string;
  /** The course and the subject of the activity. */
  courseLabel: string;
  students: ReviewStudent[];
  currentId: string | null;
  onSelectStudent: (id: string) => void;
  /** The consignas and the criteria of the activity. */
  consignas?: ReactNode;
  /** The name of the page of the sheet that is being read. */
  sheetNote?: ReactNode;
  /** The work of the student that is being read. */
  children: ReactNode;
  /** The actions of the foot: to grade, to close. */
  footer?: ReactNode;
}) {
  const index = students.findIndex((student) => student.id === currentId);
  const current = index >= 0 ? students[index] : null;

  const pendingCount = students.filter((student) => student.state === "pending").length;
  const gradedCount = students.filter((student) => student.state === "graded").length;
  const noneCount = students.filter((student) => student.state === "none").length;

  const groups: { state: ReviewState; label: string }[] = [
    { state: "pending", label: "Por calificar" },
    { state: "graded", label: "Ya calificadas" },
    { state: "none", label: "Sin entregar" },
  ];

  function move(delta: number) {
    if (index < 0) return;
    const next = students[index + delta];
    if (next) onSelectStudent(next.id);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2">
            <Chip tone={kind === "Evaluación" ? "info" : "muted"}>{kind}</Chip>
            <Chip tone={stateTone(state)}>{state}</Chip>
            <span>{courseLabel}</span>
          </DialogDescription>
        </DialogHeader>

        {/* La barra de los estudiantes: el trabajo se califica de uno en uno. */}
        <div className="rounded-idx border border-border bg-muted/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[12.2px] text-muted-foreground">
              <Users className="size-[14px]" strokeWidth={1.9} aria-hidden />
              <b className="font-medium text-foreground/80">Calificá estudiante por estudiante</b>
            </p>
            <p className="text-[12.2px] text-muted-foreground">
              {students.length} en el curso
              {pendingCount ? ` · ${pendingCount} sin nota` : ""}
              {noneCount ? ` · ${noneCount} sin entregar` : ""}
              {gradedCount ? ` · ${gradedCount} calificadas` : ""}
            </p>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {groups.map((group) => {
              const groupStudents = students.filter((student) => student.state === group.state);
              if (groupStudents.length === 0) return null;
              return (
                <span key={group.state} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11.6px] text-muted-foreground">{group.label}</span>
                  {groupStudents.map((student) => (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => onSelectStudent(student.id)}
                      title={student.name}
                      className={cn(
                        "rounded-idx border px-2 py-1 text-[12px] transition-colors",
                        student.id === currentId
                          ? "border-primary/45 bg-primary-soft text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                      )}
                    >
                      {student.name}
                      {student.detail ? ` · ${student.detail}` : ""}
                    </button>
                  ))}
                </span>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-border pt-2.5">
            <Button
              variant="outline"
              size="xs"
              icon={ChevronLeft}
              onClick={() => move(-1)}
              disabled={index <= 0}
            >
              Anterior
            </Button>
            <span className="text-[12.2px] text-muted-foreground">
              Estudiante <b className="font-medium text-foreground">{index + 1}</b> de{" "}
              <b className="font-medium text-foreground">{students.length}</b>
              {current ? (
                <>
                  {" · "}
                  <b className="font-medium text-foreground">{current.name}</b>
                </>
              ) : null}
            </span>
            <Button
              variant="outline"
              size="xs"
              onClick={() => move(1)}
              disabled={index < 0 || index >= students.length - 1}
            >
              Siguiente
              <ChevronRight className="size-[13.5px]" strokeWidth={1.9} aria-hidden />
            </Button>
          </div>
        </div>

        {consignas ? (
          <details className="group">
            <summary className="cursor-pointer text-[12.6px] text-muted-foreground">
              Ver consignas y criterios de evaluación
            </summary>
            <div className="mt-2 grid gap-2">{consignas}</div>
          </details>
        ) : null}

        {/* La hoja: el trabajo del estudiante que se está leyendo. */}
        <div className="rounded-idx border border-border bg-card p-4">
          {sheetNote ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
              {sheetNote}
            </div>
          ) : null}
          {children}
        </div>

        {footer ? <DialogFooter className="mt-1">{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}
