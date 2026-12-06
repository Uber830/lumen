import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button, Chip } from "@/components/ui-kit";
import type { ReviewStudent } from "@/features/teacher/activities/review-sheet";
import type {
  EvaluationAnswer,
  EvaluationAnswerKey,
  EvaluationAttempt,
  EvaluationQuestion,
} from "@/lib/api/types";
import { cn } from "@/lib/utils";

import { gradeLabel } from "./grade-label";
import { QuestionUnit } from "./question-unit";

export function SheetContent({
  students,
  withoutOpening,
  attempt,
  answerByQuestion,
  shown,
  keys,
  questions,
  pageCount,
  currentPage,
  goToPage,
}: {
  students: ReviewStudent[];
  withoutOpening: number;
  attempt: EvaluationAttempt | null;
  answerByQuestion: Map<string, EvaluationAnswer>;
  shown: EvaluationQuestion[];
  keys: EvaluationAnswerKey[];
  questions: EvaluationQuestion[];
  pageCount: number;
  currentPage: number;
  goToPage: (value: number) => void;
}) {
  return (
    <>
      {students.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-muted-foreground">
          Todavía nadie respondió esta evaluación
          {withoutOpening > 0 ? ` · ${withoutOpening} sin abrir` : ""}.
        </p>
      ) : (
        <>
          {attempt ? (
            <p className="mb-3 flex flex-wrap items-center gap-2 text-[12.4px] text-muted-foreground">
              <Chip tone={attempt.status === "graded" ? "ok" : "warn"}>
                {attempt.status === "graded" ? "Calificada" : "Por calificar"}
              </Chip>
              {attempt.score !== null && attempt.score !== undefined ? (
                <Chip tone="ok">
                  Nota {gradeLabel(attempt.score)}
                  {attempt.max_score !== null && attempt.max_score !== undefined
                    ? ` de ${gradeLabel(attempt.max_score)}`
                    : ""}
                </Chip>
              ) : null}
              {attempt.submitted_at ? (
                <span>
                  Respondió el {new Date(attempt.submitted_at).toLocaleDateString("es-CO")}
                </span>
              ) : (
                <span>Sin entregar</span>
              )}
            </p>
          ) : null}

          {shown.map((question) => {
            const answer = answerByQuestion.get(question.id);
            const key = keys.find((item) => item.question_id === question.id);
            return (
              <QuestionUnit key={question.id} question={question} answer={answer} key_={key} />
            );
          })}

          {questions.length > 0 ? (
            <div className="mt-4 flex items-center gap-3 border-t border-border pt-3">
              <Button
                variant="outline"
                size="xs"
                icon={ChevronLeft}
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 0}
              >
                Anterior
              </Button>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: pageCount }, (_, index) => (
                  <span
                    key={index}
                    className={cn(
                      "size-[7px] rounded-full",
                      index === currentPage ? "bg-primary" : "bg-border",
                    )}
                  />
                ))}
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= pageCount - 1}
              >
                Siguiente
                <ChevronRight className="size-[13.5px]" strokeWidth={1.9} aria-hidden />
              </Button>
              <span className="text-[12.2px] text-muted-foreground">
                Página {currentPage + 1} de {pageCount} · {questions.length} preguntas
              </span>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
