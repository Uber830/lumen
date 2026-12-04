// =============================================================================
// The module of creation of an evaluation.
// -----------------------------------------------------------------------------
// It is a page of its own, like the module of the task: an evaluation
// is a piece of content that the teacher writes, and it has questions.
//
// The page has three columns:
//   1. the data of the evaluation (title, course, due date, consignas,
//      rubric),
//   2. the index of the questions: one to pick the one to edit,
//   3. the editor of the question that is being written.
// =============================================================================

import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { Check, Copy, Eye, FileText, Medal, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Callout, ModuleHead, SectionCard } from "@/components/ui-kit";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Select } from "@/components/select-field";
import { Field, TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import {
  emptyQuestion,
  KIND_HINTS,
  KIND_LABELS,
  questionComplete,
  type QuestionDraft,
} from "@/features/teacher/evaluation-draft";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { useCreateEvaluation } from "@/features/teacher/use-evaluations";
import type { EvaluationKind } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/** Tomorrow, as the first day an evaluation can be due. */
function tomorrowISO(): string {
  const day = new Date();
  day.setDate(day.getDate() + 1);
  return day.toISOString().slice(0, 10);
}

/** The date of today, at the first minute. */
function todayStart(): Date {
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  return day;
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function NuevaEvaluacion() {
  const navigate = useNavigate();
  const { session } = useRouteContext({ from: "/docente/evaluaciones/nueva" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const createEvaluation = useCreateEvaluation(schoolId ?? "");

  const [title, setTitle] = useState("");
  const [courseSubjectId, setCourseSubjectId] = useState("");
  const [dueAt, setDueAt] = useState(tomorrowISO());
  const [duration, setDuration] = useState("");
  const [rubrica, setRubrica] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [picked, setPicked] = useState(0);
  const [faltantes, setFaltantes] = useState<string[]>([]);
  const [fallo, setFallo] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);

  const courses = myCourseSubjects.items;
  const selected = useMemo(
    () => courses.find((item) => item.id === courseSubjectId) ?? courses[0] ?? null,
    [courses, courseSubjectId],
  );
  const effectiveCourseSubjectId = selected?.id ?? "";

  // The question that is being written.
  const current = questions[picked] ?? null;

  /** The points of the evaluation, the way the head says it. */
  const totalPoints = useMemo(
    () => questions.reduce((sum, question) => sum + (Number(question.points) || 0), 0),
    [questions],
  );
  const readyCount = questions.filter(questionComplete).length;

  function updateQuestion(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((currentQuestions) =>
      currentQuestions.map((question, questionIndex) =>
        questionIndex === index ? { ...question, ...patch } : question,
      ),
    );
  }

  function addQuestion(kind: EvaluationKind) {
    setQuestions((currentQuestions) => [...currentQuestions, emptyQuestion(kind)]);
    setPicked(questions.length);
  }

  function removeQuestion(index: number) {
    setQuestions((currentQuestions) => currentQuestions.filter((_, i) => i !== index));
    setPicked((currentPicked) => Math.max(0, Math.min(currentPicked, questions.length - 2)));
  }

  function duplicateQuestion(index: number) {
    setQuestions((currentQuestions) => {
      const copy = [...currentQuestions];
      copy.splice(index + 1, 0, { ...currentQuestions[index] });
      return copy;
    });
    setPicked(index + 1);
  }

  /** What is missing to publish the evaluation. */
  const missing = useMemo(() => {
    const list: string[] = [];
    if (!title.trim()) list.push("Falta el título");
    if (!effectiveCourseSubjectId) list.push("Elegí un curso");
    if (!dueAt) list.push("Falta la fecha límite");
    else if (new Date(dueAt) <= todayStart())
      list.push("La fecha límite tiene que ser una fecha futura");
    if (!rubrica.trim()) list.push("Falta la rúbrica de calificación");
    if (questions.length === 0) list.push("Agregá al menos una pregunta");
    questions.forEach((question, index) => {
      if (!questionComplete(question)) list.push(`La pregunta ${index + 1} está incompleta`);
    });
    return list;
  }, [title, effectiveCourseSubjectId, dueAt, rubrica, questions]);

  async function publish() {
    setFaltantes([]);
    setFallo(null);
    if (missing.length > 0) {
      setFaltantes(missing);
      return;
    }

    try {
      await createEvaluation.mutateAsync({
        title: title.trim(),
        course_subject_id: effectiveCourseSubjectId,
        description: rubrica.trim() || null,
        due_at: dueAt ? new Date(`${dueAt}T23:59:00`).toISOString() : null,
        duration_minutes: duration ? Number(duration) : null,
        questions: questions.map((question) => ({
          kind: question.kind,
          prompt: question.prompt.trim(),
          options:
            question.kind === "multiple_choice" || question.kind === "multiple"
              ? question.options.map((option) => option.trim())
              : null,
          points: Number(question.points),
          answer: {
            ...(question.kind === "multiple_choice"
              ? { closed_answer: question.correct }
              : question.kind === "multiple"
                ? { closed_options: [...question.correctOptions].sort((a, b) => a - b) }
                : question.kind === "true_false"
                  ? { closed_boolean: question.boolean }
                  : { model_answer: question.modelAnswer.trim() }),
            // Why the correct answer is the correct one, when the teacher
            // writes it.
            explanation: question.explanation.trim() || null,
          },
        })),
      });
    } catch (error) {
      // The publication failed: the teacher is told, and what they
      // wrote stays on the screen.
      setFallo(error instanceof Error ? error.message : "No se pudo publicar la evaluación.");
      return;
    }

    await navigate({ to: "/docente/evaluaciones" });
  }

  if (!schoolId) {
    return (
      <div className="surface-card mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">No hay colegio activo</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu cuenta no está asociada a un colegio.
        </p>
      </div>
    );
  }

  return (
    <>
      <ModuleHead
        note={
          <>
            <Medal className="size-[14px] text-primary" strokeWidth={1.9} aria-hidden />
            <span className="font-medium text-foreground/80">Módulo de creación</span>
          </>
        }
        noteDetail={`· ${questions.length} ${questions.length === 1 ? "pregunta" : "preguntas"} · ${totalPoints} ${totalPoints === 1 ? "punto" : "puntos"} · ${readyCount} ${readyCount === 1 ? "lista" : "listas"}`}
        title="Nueva evaluación"
        description="Es contenido tuyo: lo publicas aquí lo ven solo tus estudiantes, y ellos lo responden dentro de la app."
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate({ to: "/docente/evaluaciones" })}>
              Descartar
            </Button>
            <Button icon={Check} onClick={publish} disabled={createEvaluation.isPending}>
              Publicar evaluación
            </Button>
          </>
        }
      />

      {faltantes.length > 0 ? (
        <Callout tone="warning" icon={Medal} title="Faltan cosas para publicar" className="mb-4">
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {faltantes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Callout>
      ) : null}

      {createEvaluation.isError ? (
        <Callout tone="danger" title="No se pudo publicar" className="mb-4">
          {createEvaluation.error.message}
        </Callout>
      ) : fallo ? (
        <Callout tone="danger" title="No se pudo publicar" className="mb-4">
          {fallo}
        </Callout>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[330px_300px_minmax(0,1fr)]">
        {/* Columna 1: los datos de la evaluación */}
        <div className="lg:col-start-1 lg:row-start-1 xl:col-start-1">
          <SectionCard
            title="Datos de la evaluación"
            description="Lo ve el estudiante junto con sus preguntas"
          >
            <div className="space-y-4">
              <Field label="Título *" htmlFor="titulo">
                <TextInput
                  id="titulo"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Ej. Evaluación de periodo 1"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Curso *" htmlFor="curso">
                  <Select
                    id="curso"
                    aria-label="Curso"
                    value={effectiveCourseSubjectId}
                    onChange={setCourseSubjectId}
                    disabled={courses.length === 0}
                    emptyLabel="Sin cursos asignados"
                    options={courses.map((item) => ({
                      value: item.id,
                      label: item.course_name,
                      hint: item.subject_name,
                    }))}
                    className="w-full"
                  />
                </Field>

                <Field label="Fecha límite *" htmlFor="fecha" hint="Solo fechas futuras.">
                  <TextInput
                    id="fecha"
                    type="date"
                    value={dueAt}
                    min={tomorrowISO()}
                    onChange={(event) => setDueAt(event.target.value)}
                  />
                </Field>
              </div>

              <Field
                label="Duración en minutos"
                htmlFor="duracion"
                hint="El tiempo que tiene el estudiante para responder."
              >
                <TextInput
                  id="duracion"
                  type="number"
                  min={1}
                  value={duration}
                  onChange={(event) => setDuration(event.target.value)}
                  placeholder="45"
                />
              </Field>

              <Field
                label="Rúbrica de calificación *"
                htmlFor="rubrica"
                hint="Con qué se revisa cada pregunta: procedimiento, argumentación, presentación…"
              >
                <TextArea
                  id="rubrica"
                  rows={3}
                  value={rubrica}
                  onChange={(event) => setRubrica(event.target.value)}
                  placeholder="Con qué se revisa cada pregunta"
                />
              </Field>
            </div>
          </SectionCard>
        </div>

        {/* Columna 2: el índice de preguntas */}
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

        {/* Columna 3: el editor de la pregunta */}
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
                {/*
                  The type of a question is chosen when it is added, and
                  it does not change afterwards: it is said here, not
                  asked again.
                */}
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
                                    ? current.correctOptions.filter(
                                        (index) => index !== optionIndex,
                                      )
                                    : [...current.correctOptions, optionIndex].sort(
                                        (a, b) => a - b,
                                      ),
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
                                  options: current.options.filter(
                                    (_, index) => index !== optionIndex,
                                  ),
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
                        onClick={() =>
                          updateQuestion(picked, { options: [...current.options, ""] })
                        }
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
                      onChange={(event) =>
                        updateQuestion(picked, { modelAnswer: event.target.value })
                      }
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
                    onChange={(event) =>
                      updateQuestion(picked, { explanation: event.target.value })
                    }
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
      </div>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Así ve la pregunta el estudiante</DialogTitle>
            <DialogDescription>
              Sin la respuesta correcta ni la explicación: así le llega al curso.
            </DialogDescription>
          </DialogHeader>

          {current ? (
            <div className="space-y-3">
              <Callout tone="info" icon={FileText}>
                {current.prompt.trim() || "El estudiante ve las preguntas que están escritas."}
              </Callout>
              {current.kind === "multiple_choice" || current.kind === "multiple" ? (
                <ul className="space-y-1.5">
                  {current.options.map((option, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-2 rounded-idx border border-border px-3 py-2 text-[13px]"
                    >
                      <b className="font-mono text-[11.5px] text-muted-foreground">
                        {LETTERS[index] ?? index + 1}
                      </b>
                      <span>{option || `Opción ${LETTERS[index] ?? index + 1}`}</span>
                      {current.kind === "multiple" ? (
                        <span className="ml-auto font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
                          Casillas
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : current.kind === "true_false" ? (
                <Callout tone="info" icon={FileText}>
                  El estudiante elige entre verdadero y falso.
                </Callout>
              ) : (
                <Callout tone="info" icon={FileText}>
                  El estudiante escribe su respuesta en un campo de texto.
                </Callout>
              )}
              <p className="text-[12px] text-muted-foreground">
                La respuesta correcta y la explicación solo las ve el docente, y el estudiante
                después de que publiques la nota.
              </p>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="primary" onClick={() => setPreview(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
