import { Chip } from "@/components/ui-kit";
import { readAnswer, readKey } from "@/features/evaluations/answer-text";
import { MathText } from "@/features/math/math-text";
import type { EvaluationAnswerKey, EvaluationQuestion } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/**
 * One question of the sheet: the enunciado, what the student answered
 * and what the truth was.
 */
export function QuestionUnit({
  question,
  answer,
  key_,
}: {
  question: EvaluationQuestion;
  answer:
    | {
        closed_answer: number | null;
        closed_boolean: boolean | null;
        text_answer: string | null;
        closed_options?: number[] | null;
        points_awarded?: number | string | null;
        feedback?: string | null;
      }
    | undefined;
  key_: EvaluationAnswerKey | undefined;
}) {
  const studentAnswer = readAnswer(question, answer);
  const truth = readKey(question, key_);
  const correct = studentAnswer === null ? null : studentAnswer === truth;

  return (
    <section
      className={cn(
        "mb-3 rounded-idx border p-3",
        correct === false ? "border-destructive/35" : "border-border",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium">
          {question.position ? `Pregunta ${question.position}` : "Pregunta"}
        </p>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11.5px] text-muted-foreground">
            {question.points} pts
          </span>
          <Chip tone={correct === null ? "warn" : correct ? "ok" : "danger"}>
            {correct === null ? "Sin responder" : correct ? "Correcta" : "Incorrecta"}
          </Chip>
        </div>
      </div>

      <p className="mb-3 text-[13.4px] leading-relaxed text-foreground/90">
        <MathText text={question.prompt} />
      </p>

      <div className="grid gap-2">
        <div
          className={cn(
            "rounded-idx border px-3 py-2",
            correct === false ? "border-destructive/30 bg-destructive-soft" : "border-border",
          )}
        >
          <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
            Respondió el estudiante
          </p>
          <p className="text-[13.2px]">
            {studentAnswer === null ? (
              <span className="text-muted-foreground">Sin responder</span>
            ) : (
              <MathText text={studentAnswer} />
            )}
          </p>
        </div>

        <div className="rounded-idx border border-success/30 bg-success-soft px-3 py-2">
          <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
            Respuesta correcta
          </p>
          <p className="text-[13.2px]">
            {truth === null ? (
              <span className="text-muted-foreground">Sin clave</span>
            ) : (
              <MathText text={truth} />
            )}
          </p>
        </div>

        {answer?.feedback ? (
          <div className="rounded-idx border border-border bg-muted/30 px-3 py-2">
            <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
              Tu comentario
            </p>
            <p className="text-[13.2px]">{answer.feedback}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
