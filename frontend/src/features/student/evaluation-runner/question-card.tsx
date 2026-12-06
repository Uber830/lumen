import { ChevronLeft, ChevronRight, Loader2, Send } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";

import { SectionCard } from "@/components/ui-kit";
import { MathText } from "@/features/math/math-text";
import { type EvaluationAnswerInput } from "@/features/student/use-evaluations";
import type {
  SaveEvaluationAnswerResult,
  SubmitEvaluationAttemptResult,
} from "@/features/student/use-evaluations";
import type { EvaluationQuestion } from "@/lib/api/types";

import { QuestionInput } from "./question-input";

/** The name of each kind of question, as the student reads it. */
const KIND_LABEL: Record<string, string> = {
  multiple_choice: "Opción múltiple",
  multiple: "Varias correctas",
  true_false: "Verdadero o falso",
  open: "Respuesta abierta",
};

export function QuestionCard({
  index,
  list,
  question,
  answers,
  chooseOption,
  chooseMultiple,
  chooseBoolean,
  saveText,
  commitText,
  removeAnswer,
  handleSubmit,
  setIndex,
  save,
  submit,
}: {
  index: number;
  list: EvaluationQuestion[];
  question: EvaluationQuestion;
  answers: Record<string, EvaluationAnswerInput>;
  chooseOption: (optionIndex: number) => void;
  chooseMultiple: (optionIndex: number) => void;
  chooseBoolean: (value: boolean) => void;
  saveText: (text: string) => void;
  commitText: (text: string) => void;
  removeAnswer: () => void;
  handleSubmit: () => void;
  setIndex: Dispatch<SetStateAction<number>>;
  save: SaveEvaluationAnswerResult;
  submit: SubmitEvaluationAttemptResult;
}) {
  return (
    <SectionCard
      title={`Pregunta ${index + 1} de ${list.length}`}
      description={`${KIND_LABEL[question.kind] ?? "Respuesta abierta"} · ${question.points} puntos`}
    >
      <p className="text-base font-medium">
        <MathText text={question.prompt} />
      </p>

      <div className="mt-4">
        <QuestionInput
          question={question}
          answer={answers[question.id] ?? null}
          onChoose={chooseOption}
          onChooseMultiple={chooseMultiple}
          onChooseBoolean={chooseBoolean}
          onChangeText={saveText}
          onCommitText={commitText}
        />
      </div>

      {save.isError ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {save.error.message}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
            disabled={index === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft className="size-4" /> Anterior
          </button>
          <button
            type="button"
            onClick={() => setIndex((value) => Math.min(list.length - 1, value + 1))}
            disabled={index >= list.length - 1}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Siguiente <ChevronRight className="size-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {answers[question.id] ? (
            <button
              type="button"
              onClick={removeAnswer}
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted"
            >
              Quitar respuesta
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submit.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submit.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            Entregar
          </button>
        </div>
      </div>

      {submit.isError ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {submit.error.message}
        </p>
      ) : null}
    </SectionCard>
  );
}
