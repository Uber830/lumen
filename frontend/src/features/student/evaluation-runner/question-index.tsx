import { type Dispatch, type SetStateAction } from "react";

import { SectionCard } from "@/components/ui-kit";
import type { EvaluationAnswerInput } from "@/features/student/use-evaluations";
import type { EvaluationQuestion } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export function QuestionIndex({
  list,
  answers,
  index,
  setIndex,
  onExit,
}: {
  list: EvaluationQuestion[];
  answers: Record<string, EvaluationAnswerInput>;
  index: number;
  setIndex: Dispatch<SetStateAction<number>>;
  onExit: () => void;
}) {
  return (
    <SectionCard title="Preguntas" bodyClassName="p-4">
      <div className="grid grid-cols-6 gap-2 lg:grid-cols-5">
        {list.map((item, position) => {
          const answered = Boolean(answers[item.id]);
          const active = position === index;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Ir a la pregunta ${position + 1}`}
              className={cn(
                "grid size-9 place-items-center rounded-lg border text-xs font-semibold transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : answered
                    ? "border-primary/40 bg-primary-soft text-primary"
                    : "border-border text-muted-foreground hover:bg-muted",
              )}
            >
              {position + 1}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Respondidas: {Object.keys(answers).length} de {list.length}
      </p>
      <button
        type="button"
        onClick={onExit}
        className="mt-4 w-full rounded-lg border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
      >
        Guardar y salir
      </button>
    </SectionCard>
  );
}
