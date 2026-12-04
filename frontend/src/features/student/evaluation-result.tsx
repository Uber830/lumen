// =============================================================================
// The result of an evaluation the student answered.
// -----------------------------------------------------------------------------
// The sheet of the evaluation as the student answered it: the question in
// the format it was asked, the answer they gave, the truth, and why the
// truth is the truth when the teacher wrote it.
//
// The truth waits for the teacher: while the evaluation is being reviewed
// the sheet shows the questions and the answers, and says that the review
// is still on its way.
// =============================================================================

import { AlertTriangle, Check, ChevronLeft, ChevronRight, CircleHelp, X } from "lucide-react";
import { useState } from "react";

import { Button, Callout, Chip, EmptyState } from "@/components/ui-kit";
import { MathText } from "@/features/math/math-text";
import { readAnswer, readExplanation, readKey } from "@/features/evaluations/answer-text";
import type { AttemptReviewItem } from "@/features/student/use-evaluations";
import { cn } from "@/lib/utils";

/** The points of a question, as the sheet writes them. */
function pointsLabel(points: string | number | null | undefined): string {
  const value = Number(points);
  if (points === null || points === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(2);
}

/** The score of the attempt, as the list of evaluations writes it. */
function scoreLabel(score: string | number | null | undefined): string {
  const value = Number(score);
  if (score === null || score === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(1);
}

/** The maximum score of the attempt, as the list of evaluations writes it. */
function maxScoreLabel(maxScore: string | number | null | undefined): string {
  const value = Number(maxScore);
  if (maxScore === null || maxScore === undefined || Number.isNaN(value)) return "—";
  return String(value);
}

/**
 * Whether the answer of the student is the truth.
 *
 * An open question has no truth to compare with: the teacher reads it and
 * gives the points, so there the sheet shows the points and not a verdict.
 * The same happens while the evaluation waits for the teacher: there is
 * no truth to compare with yet.
 */
function verdictOf(
  item: AttemptReviewItem,
  graded: boolean,
): "correcta" | "incorrecta" | "sin_responder" | "revisada" | "en_revision" {
  if (!item.answer) return "sin_responder";
  if (!graded) return "en_revision";
  if (item.question.kind === "open") return "revisada";
  const answer = readAnswer(item.question, item.answer);
  const truth = readKey(item.question, item.key ?? undefined);
  if (answer === null) return "sin_responder";
  if (truth === null) return "revisada";
  return answer === truth ? "correcta" : "incorrecta";
}

const VERDICTS = {
  correcta: { label: "Correcta", tone: "ok" as const, icon: Check },
  incorrecta: { label: "Incorrecta", tone: "danger" as const, icon: X },
  sin_responder: { label: "Sin responder", tone: "warn" as const, icon: AlertTriangle },
  revisada: { label: "Revisada por tu docente", tone: "info" as const, icon: CircleHelp },
  en_revision: { label: "En revisión", tone: "muted" as const, icon: CircleHelp },
};

/** One question of the sheet. */
function ReviewQuestion({ item, graded }: { item: AttemptReviewItem; graded: boolean }) {
  const verdict = verdictOf(item, graded);
  const meta = VERDICTS[verdict];
  const Icon = meta.icon;

  const answer = readAnswer(item.question, item.answer ?? undefined);
  const truth = readKey(item.question, item.key ?? undefined);
  const explanation = readExplanation(item.key ?? undefined);
  const feedback = item.answer?.feedback?.trim() ?? "";

  const awarded = item.answer?.points_awarded;

  return (
    <section
      className={cn(
        "rounded-idx border p-3",
        verdict === "incorrecta" ? "border-destructive/35" : "border-border",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium">Pregunta {item.question.position || "—"}</p>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11.5px] text-muted-foreground">
            {pointsLabel(item.question.points)} pts
          </span>
          {awarded !== null && awarded !== undefined ? (
            <span className="font-mono text-[11.5px] text-foreground">
              {pointsLabel(awarded)} pts
            </span>
          ) : null}
          <Chip tone={meta.tone}>
            <Icon className="size-3" aria-hidden />
            {meta.label}
          </Chip>
        </div>
      </div>

      <p className="mb-3 text-[13.4px] leading-relaxed text-foreground/90">
        <MathText text={item.question.prompt} />
      </p>

      <div className="grid gap-2">
        <div
          className={cn(
            "rounded-idx border px-3 py-2",
            verdict === "incorrecta"
              ? "border-destructive/30 bg-destructive-soft"
              : "border-border",
          )}
        >
          <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
            Tu respuesta
          </p>
          <p className="text-[13.2px]">
            {answer === null ? (
              <span className="text-muted-foreground">Sin responder</span>
            ) : (
              <MathText text={answer} />
            )}
          </p>
        </div>

        {truth !== null ? (
          <div className="rounded-idx border border-success/30 bg-success-soft px-3 py-2">
            <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
              Respuesta correcta
            </p>
            <p className="text-[13.2px]">
              <MathText text={truth} />
            </p>
          </div>
        ) : null}

        {explanation ? (
          <div className="rounded-idx border border-primary/25 bg-primary-soft/50 px-3 py-2">
            <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
              Por qué
            </p>
            <p className="text-[13.2px] leading-relaxed">
              <MathText text={explanation} />
            </p>
          </div>
        ) : null}

        {feedback ? (
          <div className="rounded-idx border border-border bg-muted/30 px-3 py-2">
            <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
              Comentario de tu docente
            </p>
            <p className="text-[13.2px] leading-relaxed">{feedback}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function EvaluationResult({
  items,
  graded,
  score,
  maxScore,
}: {
  /** The questions of the evaluation, with the answers and the truth. */
  items: AttemptReviewItem[];
  /** Whether the teacher already closed the evaluation. */
  graded: boolean;
  score: string | number | null;
  maxScore: string | number | null;
}) {
  // The sheet is read one question at a time: the whole evaluation at
  // once takes the screen and the reader loses the question they are
  // on. The foot of the sheet says how many there are and moves
  // between them.
  const [page, setPage] = useState(0);
  const current = Math.min(page, Math.max(items.length - 1, 0));

  if (items.length === 0) {
    return (
      <EmptyState
        icon={CircleHelp}
        title="Esta evaluación no tiene preguntas"
        description="La docente todavía no publicó las preguntas de esta evaluación."
      />
    );
  }

  return (
    <div className="space-y-3">
      {!graded ? (
        <Callout tone="info" icon={CircleHelp} title="Tu docente todavía la está revisando">
          Ya podés ver las preguntas y tus respuestas. La respuesta correcta y la explicación
          aparecen cuando la docente termine de revisar la evaluación.
        </Callout>
      ) : null}

      {graded ? (
        <p className="text-[13.4px]">
          Puntaje:{" "}
          <span className="font-mono text-[13px] text-foreground">
            {scoreLabel(score)}
            {maxScore !== null && maxScore !== undefined ? ` / ${maxScoreLabel(maxScore)}` : ""}
          </span>
        </p>
      ) : null}

      <ReviewQuestion key={items[current].question.id} item={items[current]} graded={graded} />

      {items.length > 1 ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
          <Button
            variant="outline"
            size="xs"
            icon={ChevronLeft}
            onClick={() => setPage(current - 1)}
            disabled={current <= 0}
          >
            Anterior
          </Button>
          <div className="flex items-center gap-1.5">
            {items.map((item, index) => (
              <span
                key={item.question.id}
                className={cn(
                  "size-[7px] rounded-full",
                  index === current ? "bg-primary" : "bg-border",
                )}
              />
            ))}
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => setPage(current + 1)}
            disabled={current >= items.length - 1}
          >
            Siguiente
            <ChevronRight className="size-[13.5px]" strokeWidth={1.9} aria-hidden />
          </Button>
          <span className="text-[12.2px] text-muted-foreground">
            Pregunta {current + 1} de {items.length}
          </span>
        </div>
      ) : null}
    </div>
  );
}
