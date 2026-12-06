import { MathText } from "@/features/math/math-text";
import type { EvaluationAnswerInput } from "@/features/student/use-evaluations";
import type { EvaluationQuestion } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/** The input of a question, one per kind. */
export function QuestionInput({
  question,
  answer,
  onChoose,
  onChooseMultiple,
  onChooseBoolean,
  onChangeText,
  onCommitText,
}: {
  question: EvaluationQuestion;
  answer: EvaluationAnswerInput | null;
  onChoose: (index: number) => void;
  onChooseMultiple: (index: number) => void;
  onChooseBoolean: (value: boolean) => void;
  onChangeText: (text: string) => void;
  onCommitText: (text: string) => void;
}) {
  if (question.kind === "multiple") {
    const marked = answer?.kind === "multiple" ? answer.indexes : [];
    return (
      <ul className="space-y-2">
        {(question.options ?? []).map((option, optionIndex) => {
          const selected = marked.includes(optionIndex);
          return (
            <li key={`${question.id}-${optionIndex}`}>
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors",
                  selected ? "border-primary bg-primary-soft" : "border-border hover:bg-muted",
                )}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => onChooseMultiple(optionIndex)}
                  className="accent-[var(--color-primary)]"
                />
                <MathText text={option} />
              </label>
            </li>
          );
        })}
      </ul>
    );
  }

  if (question.kind === "multiple_choice") {
    return (
      <ul className="space-y-2">
        {(question.options ?? []).map((option, optionIndex) => {
          const selected = answer?.kind === "multiple_choice" && answer.index === optionIndex;
          return (
            <li key={`${question.id}-${optionIndex}`}>
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors",
                  selected ? "border-primary bg-primary-soft" : "border-border hover:bg-muted",
                )}
              >
                <input
                  type="radio"
                  name={question.id}
                  checked={selected}
                  onChange={() => onChoose(optionIndex)}
                  className="accent-[var(--color-primary)]"
                />
                <MathText text={option} />
              </label>
            </li>
          );
        })}
      </ul>
    );
  }

  if (question.kind === "true_false") {
    const options: Array<{ label: string; value: boolean }> = [
      { label: "Verdadero", value: true },
      { label: "Falso", value: false },
    ];
    return (
      <ul className="space-y-2">
        {options.map((option) => {
          const selected = answer?.kind === "true_false" && answer.value === option.value;
          return (
            <li key={option.value ? "true" : "false"}>
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors",
                  selected ? "border-primary bg-primary-soft" : "border-border hover:bg-muted",
                )}
              >
                <input
                  type="radio"
                  name={question.id}
                  checked={selected}
                  onChange={() => onChooseBoolean(option.value)}
                  className="accent-[var(--color-primary)]"
                />
                {option.label}
              </label>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <textarea
      rows={5}
      value={answer?.kind === "open" ? answer.text : ""}
      onChange={(event) => onChangeText(event.target.value)}
      onBlur={(event) => onCommitText(event.target.value)}
      placeholder="Escribe tu respuesta..."
      className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
    />
  );
}
