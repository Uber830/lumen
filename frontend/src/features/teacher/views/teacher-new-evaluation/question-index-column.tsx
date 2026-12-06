import { Plus } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";

import { Button, SectionCard } from "@/components/ui-kit";
import {
  KIND_HINTS,
  KIND_LABELS,
  questionComplete,
  type QuestionDraft,
} from "@/features/teacher/evaluation-draft";
import type { EvaluationKind } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export function QuestionIndexColumn({
  questions,
  picked,
  setPicked,
  addQuestion,
}: {
  questions: QuestionDraft[];
  picked: number;
  setPicked: Dispatch<SetStateAction<number>>;
  addQuestion: (kind: EvaluationKind) => void;
}) {
  return (
    <div className="lg:col-start-1 lg:row-start-2 xl:col-start-2 xl:row-start-1">
      <SectionCard title="Preguntas" description="Elige una para editarla">
        {questions.length === 0 ? (
          <p className="px-1 py-2 text-[12.6px] text-muted-foreground">
            Todavía no hay preguntas. Agregá la primera abajo.
          </p>
        ) : (
          <ul className="flex flex-col gap-[7px]">
            {questions.map((question, index) => (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => setPicked(index)}
                  className={cn(
                    "flex w-full items-center gap-[10px] rounded-idx border px-[11px] py-[10px] text-left transition-colors",
                    index === picked
                      ? "border-primary/45 bg-primary-soft"
                      : "border-border hover:border-input",
                  )}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-idx bg-secondary font-mono text-[11px] text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">
                      {question.prompt.trim() || "Sin enunciado"}
                    </span>
                    <span className="block truncate text-[11.6px] text-muted-foreground">
                      {KIND_LABELS[question.kind]} · {question.points || 0} pts
                    </span>
                  </span>
                  <span
                    className={cn(
                      "size-[9px] shrink-0 rounded-full",
                      questionComplete(question) ? "bg-success" : "bg-warning",
                    )}
                    title={questionComplete(question) ? "Lista" : "Incompleta"}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          {(Object.keys(KIND_LABELS) as EvaluationKind[]).map((kind) => (
            <Button
              key={kind}
              variant="outline"
              size="xs"
              icon={Plus}
              onClick={() => addQuestion(kind)}
              title={KIND_HINTS[kind]}
            >
              {KIND_LABELS[kind]}
            </Button>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
