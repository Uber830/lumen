import { Copy, Eye, Plus, Trash2 } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";

import { Button, SectionCard } from "@/components/ui-kit";
import { Field, TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import { KIND_HINTS, KIND_LABELS, type QuestionDraft } from "@/features/teacher/evaluation-draft";
import type { EvaluationKind } from "@/lib/api/types";
import { cn } from "@/lib/utils";

import { LETTERS } from "./letters";

export function QuestionEditorColumn({
  current,
  picked,
  setPreview,
  duplicateQuestion,
  removeQuestion,
  updateQuestion,
  addQuestion,
}: {
  current: QuestionDraft | null;
  picked: number;
  setPreview: Dispatch<SetStateAction<boolean>>;
  duplicateQuestion: (index: number) => void;
  removeQuestion: (index: number) => void;
  updateQuestion: (index: number, patch: Partial<QuestionDraft>) => void;
  addQuestion: (kind: EvaluationKind) => void;
}) {
  return (
    <div className="lg:col-start-2 lg:row-start-1 xl:col-start-3 xl:row-start-1">
      {current ? (
        <SectionCard
          title={`Pregunta ${picked + 1}`}
          description={KIND_HINTS[current.kind]}
          actions={
            <>
              <Button variant="outline" size="xs" icon={Eye} onClick={() => setPreview(true)}>
                Vista del estudiante
              </Button>
              <Button
                variant="ghost"
                size="xs"
                icon={Copy}
                onClick={() => duplicateQuestion(picked)}
                aria-label="Duplicar la pregunta"
              />
              <Button
                variant="ghost"
                size="xs"
                icon={Trash2}
                onClick={() => removeQuestion(picked)}
                aria-label="Eliminar la pregunta"
              />
            </>
          }
        >
          <div className="space-y-4">
            {/* The type of a question is chosen when it is added and does not change
                afterwards: it is said here, not asked again. */}
            <p className="flex items-center gap-2 text-[12px] text-muted-foreground">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em]">
                Tipo
              </span>
              <span className="rounded-idx border border-border bg-muted px-2 py-0.5 text-[12px] text-foreground">
                {KIND_LABELS[current.kind]}
              </span>
            </p>

            <Field label="Enunciado *" htmlFor="enunciado">
              <TextArea
                id="enunciado"
                rows={3}
                value={current.prompt}
                onChange={(event) => updateQuestion(picked, { prompt: event.target.value })}
                placeholder="Escribe la pregunta que verá el estudiante"
              />
            </Field>

            {current.kind === "multiple_choice" || current.kind === "multiple" ? (
              <Field
                label="Opciones"
                hint={
                  current.kind === "multiple"
                    ? "Marcá todas las opciones que son correctas."
                    : "Marcá la opción correcta."
                }
              >
                <div className="space-y-2">
                  {current.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex items-center gap-2">
                      <span className="w-4 shrink-0 text-center font-mono text-[11.5px] text-muted-foreground">
                        {LETTERS[optionIndex] ?? optionIndex + 1}
                      </span>
                      {current.kind === "multiple" ? (
                        <input
                          type="checkbox"
                          checked={current.correctOptions.includes(optionIndex)}
                          onChange={() =>
                            updateQuestion(picked, {
                              correctOptions: current.correctOptions.includes(optionIndex)
                                ? current.correctOptions.filter((index) => index !== optionIndex)
                                : [...current.correctOptions, optionIndex].sort((a, b) => a - b),
                            })
                          }
                          aria-label={`Opción correcta ${optionIndex + 1}`}
                        />
                      ) : (
                        <input
                          type="radio"
                          name={`correct-${picked}`}
                          checked={current.correct === optionIndex}
                          onChange={() => updateQuestion(picked, { correct: optionIndex })}
                          aria-label={`Opción correcta ${optionIndex + 1}`}
                        />
                      )}
                      <TextInput
                        value={option}
                        onChange={(event) =>
                          updateQuestion(picked, {
                            options: current.options.map((value, index) =>
                              index === optionIndex ? event.target.value : value,
                            ),
                          })
                        }
                        placeholder={`Opción ${LETTERS[optionIndex] ?? optionIndex + 1}`}
                        aria-label={`Texto de la opción ${optionIndex + 1}`}
                      />
                      {current.options.length > 2 ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateQuestion(picked, {
                              options: current.options.filter((_, index) => index !== optionIndex),
                              correct:
                                current.correct > optionIndex
                                  ? current.correct - 1
                                  : current.correct,
                              correctOptions: current.correctOptions
                                .filter((index) => index !== optionIndex)
                                .map((index) => (index > optionIndex ? index - 1 : index)),
                            })
                          }
                          className="shrink-0 rounded-idx border border-border p-1.5 text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive-soft hover:text-destructive"
                          aria-label={`Quitar la opción ${optionIndex + 1}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="xs"
                    icon={Plus}
                    onClick={() => updateQuestion(picked, { options: [...current.options, ""] })}
                  >
                    Agregar opción
                  </Button>
                </div>
              </Field>
            ) : current.kind === "true_false" ? (
              <Field label="Respuesta correcta">
                <div className="flex gap-2">
                  {[
                    { value: true, label: "Verdadero" },
                    { value: false, label: "Falso" },
                  ].map((option) => (
                    <label
                      key={option.label}
                      className={cn(
                        "flex flex-1 cursor-pointer items-center gap-2 rounded-idx border px-3 py-2 text-[13px]",
                        current.boolean === option.value
                          ? "border-primary/45 bg-primary-soft"
                          : "border-border",
                      )}
                    >
                      <input
                        type="radio"
                        name={`boolean-${picked}`}
                        checked={current.boolean === option.value}
                        onChange={() => updateQuestion(picked, { boolean: option.value })}
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </Field>
            ) : (
              <Field
                label="Respuesta esperada *"
                hint="Se compara con la respuesta del estudiante para marcarla."
              >
                <TextArea
                  rows={2}
                  value={current.modelAnswer}
                  onChange={(event) => updateQuestion(picked, { modelAnswer: event.target.value })}
                  placeholder="Lo que el estudiante debe responder"
                />
              </Field>
            )}

            <Field label="Puntaje de la pregunta" htmlFor="puntaje">
              <TextInput
                id="puntaje"
                type="number"
                min={0}
                step="0.5"
                className="max-w-[120px]"
                value={current.points}
                onChange={(event) => updateQuestion(picked, { points: event.target.value })}
              />
            </Field>

            <Field
              label="Por qué es la respuesta correcta"
              hint="Opcional. El estudiante lo lee en el resultado de la evaluación."
            >
              <TextArea
                rows={2}
                value={current.explanation}
                onChange={(event) => updateQuestion(picked, { explanation: event.target.value })}
                placeholder="La razón, en una frase"
              />
            </Field>
          </div>
        </SectionCard>
      ) : (
        <SectionCard
          title="Agrega la primera pregunta"
          description="Elige el tipo y empieza a escribir"
        >
          <div className="space-y-2">
            {(Object.keys(KIND_LABELS) as EvaluationKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => addQuestion(kind)}
                className="flex w-full items-center gap-[10px] rounded-idx border border-border px-[11px] py-[10px] text-left transition-colors hover:border-primary/45 hover:bg-primary-soft"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-idx bg-secondary text-primary">
                  <Plus className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium">{KIND_LABELS[kind]}</span>
                  <span className="block text-[11.6px] text-muted-foreground">
                    {KIND_HINTS[kind]}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
