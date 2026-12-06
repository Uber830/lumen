import { Check } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Button } from "@/components/ui-kit";
import { MathText } from "@/features/math/math-text";
import { TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import type { ReviewStudent } from "@/features/teacher/activities/review-sheet";
import { useGradeAttempt } from "@/features/teacher/use-review";
import type { EvaluationQuestion } from "@/lib/api/types";

export function GradeDialog({
  grading,
  setGrading,
  alreadyGraded,
  student,
  openQuestions,
  points,
  setPoints,
  feedback,
  setFeedback,
  gradeError,
  setGradeError,
  gradeAttempt,
  saveGrade,
}: {
  grading: boolean;
  setGrading: Dispatch<SetStateAction<boolean>>;
  alreadyGraded: boolean;
  student: ReviewStudent | null;
  openQuestions: EvaluationQuestion[];
  points: Record<string, string>;
  setPoints: Dispatch<SetStateAction<Record<string, string>>>;
  feedback: Record<string, string>;
  setFeedback: Dispatch<SetStateAction<Record<string, string>>>;
  gradeError: string | null;
  setGradeError: Dispatch<SetStateAction<string | null>>;
  gradeAttempt: ReturnType<typeof useGradeAttempt>;
  saveGrade: () => Promise<void>;
}) {
  return (
    <Dialog open={grading} onOpenChange={setGrading}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {alreadyGraded ? "Editar la nota de" : "Calificar a"} {student?.name ?? "el estudiante"}
          </DialogTitle>
          <DialogDescription>
            Las preguntas de opción múltiple y de verdadero o falso ya están corregidas por el
            servidor. Acá van los puntos de las abiertas; el comentario lo lee el estudiante.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          {openQuestions.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">
              Esta evaluación no tiene preguntas abiertas: el servidor ya corrigió las cerradas. Al
              guardar la nota, el intento queda cerrado con ese resultado.
            </p>
          ) : null}

          {openQuestions.map((question, index) => (
            <div key={question.id} className="grid gap-2">
              <p className="text-[13px] font-medium">
                {question.position ? `Pregunta ${question.position}` : `Pregunta ${index + 1}`} ·{" "}
                <span className="font-mono text-[11.5px] text-muted-foreground">
                  {question.points} pts
                </span>
              </p>
              <p className="text-[12.8px] text-muted-foreground">
                <MathText text={question.prompt} />
              </p>

              <div className="grid gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                <TextInput
                  type="number"
                  min={0}
                  max={question.points}
                  step="0.5"
                  value={points[question.id] ?? ""}
                  onChange={(event) => {
                    setPoints((previous) => ({ ...previous, [question.id]: event.target.value }));
                    setGradeError(null);
                  }}
                  placeholder={`0 a ${question.points}`}
                  aria-label={`Puntos de la pregunta ${question.position ?? index + 1}`}
                />
                <TextArea
                  rows={2}
                  value={feedback[question.id] ?? ""}
                  onChange={(event) =>
                    setFeedback((previous) => ({
                      ...previous,
                      [question.id]: event.target.value,
                    }))
                  }
                  placeholder="Comentario para el estudiante"
                />
              </div>
            </div>
          ))}
        </div>

        {gradeError ? (
          <p role="alert" className="text-[12.8px] text-destructive">
            {gradeError}
          </p>
        ) : null}

        {gradeAttempt.isError ? (
          <p role="alert" className="text-[12.8px] text-destructive">
            {gradeAttempt.error.message}
          </p>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={() => setGrading(false)}>
            Cancelar
          </Button>
          <Button icon={Check} onClick={() => void saveGrade()} disabled={gradeAttempt.isPending}>
            Guardar la nota
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
