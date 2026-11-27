import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { FileCheck2, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Chip, EmptyState, PageHeader, SectionCard, Toolbar } from "@/components/ui-kit";
import { StatusBadge } from "@/components/status-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { ActivityTable, SegmentedTabs } from "@/features/teacher/activities/activity-table";
import { Field, SelectInput, TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { useCreateEvaluation, useTeacherEvaluations } from "@/features/teacher/use-evaluations";
import type { EvaluationKind } from "@/lib/api/types";
import type {
  ActivityColumn,
  CreateEvaluationInput,
  EvaluationQuestionDraft,
  SegmentTab,
} from "@/features/teacher/types";

export const Route = createFileRoute("/docente/evaluaciones")({
  head: () => ({
    meta: [
      { title: "Evaluaciones — Lumen" },
      {
        name: "description",
        content:
          "Las evaluaciones que creás para tus cursos, con las entregas que esperan por nota.",
      },
      { property: "og:title", content: "Evaluaciones — Lumen" },
      {
        property: "og:description",
        content:
          "Evaluaciones con preguntas, respuesta correcta y puntos, respondidas dentro de la app.",
      },
    ],
  }),
  component: Evaluaciones,
});

/** The date of a due date, as the table shows it. */
function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("es-CO");
}

/** The name of the kind of a question, as a person says it. */
const KIND_LABELS: Record<EvaluationKind, string> = {
  multiple_choice: "Selección múltiple",
  true_false: "Verdadero o falso",
  open: "Abierta",
};

const COLUMNS: ActivityColumn[] = [
  { header: "Evaluación" },
  { header: "Curso", width: "120px" },
  { header: "Entregas", width: "120px" },
  { header: "Vence", width: "110px" },
  { header: "Preguntas", width: "110px" },
  { header: "Estado", width: "130px" },
  { header: "", width: "160px" },
];

export function Evaluaciones() {
  const { session } = useRouteContext({ from: "/docente/evaluaciones" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const evaluations = useTeacherEvaluations(schoolId);
  const createEvaluation = useCreateEvaluation(schoolId ?? "");

  const [tab, setTab] = useState("pending");
  const [course, setCourse] = useState("all");
  const [open, setOpen] = useState(false);

  const courses = useMemo(
    () => [...new Set(myCourseSubjects.items.map((item) => item.course_name))],
    [myCourseSubjects.items],
  );

  // The state of an evaluation comes from its attempts: the ones that
  // are not graded yet are work that waits.
  const gradedEvaluations = useMemo(
    () =>
      evaluations.items.filter(
        (evaluation) => evaluation.attempts > 0 && evaluation.pending_attempts === 0,
      ),
    [evaluations.items],
  );
  const pendingEvaluations = useMemo(
    () =>
      evaluations.items.filter(
        (evaluation) => evaluation.pending_attempts > 0 || evaluation.attempts === 0,
      ),
    [evaluations.items],
  );

  const tabs: SegmentTab[] = [
    { id: "pending", label: "Por calificar", count: pendingEvaluations.length },
    { id: "graded", label: "Calificadas", count: gradedEvaluations.length },
  ];

  const visible = useMemo(() => {
    const base = tab === "graded" ? gradedEvaluations : pendingEvaluations;
    return base.filter((evaluation) => {
      if (course !== "all" && evaluation.course_name !== course) return false;
      return true;
    });
  }, [tab, pendingEvaluations, gradedEvaluations, course]);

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
      <PageHeader
        title="Evaluaciones"
        subtitle="Las evaluaciones que creás para tus cursos: preguntas con su respuesta correcta y su puntaje. Tus estudiantes las responden dentro de la app y vos calificás las preguntas abiertas."
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <SegmentedTabs tabs={tabs} value={tab} onChange={setTab} />

          <select
            value={course}
            onChange={(event) => setCourse(event.target.value)}
            aria-label="Filtrar por curso"
            className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
          >
            <option value="all">Todos los cursos</option>
            {courses.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <div className="ml-auto flex items-center gap-2.5">
            <Chip tone="muted">{visible.length} evaluaciones</Chip>
            <Button icon={Plus} onClick={() => setOpen(true)}>
              Nueva evaluación
            </Button>
          </div>
        </Toolbar>

        {evaluations.isLoading ? (
          <p className="px-[18px] py-6 text-sm text-muted-foreground">
            Cargando tus evaluaciones...
          </p>
        ) : evaluations.isError ? (
          <p role="alert" className="px-[18px] py-6 text-sm text-destructive">
            {evaluations.error?.message ?? "No se pudieron cargar tus evaluaciones."}
          </p>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title={
              tab === "graded" ? "Nada calificado todavía" : "No hay evaluaciones por calificar"
            }
            description={
              tab === "graded"
                ? "Cuando califiques las respuestas abiertas, la evaluación queda acá con su nota."
                : "Esta lista se llena cuando tus estudiantes responden: ahí ves qué contestaron y qué está mal."
            }
          />
        ) : (
          <ActivityTable
            caption="Las evaluaciones de tus cursos, con las entregas que esperan por nota."
            columns={COLUMNS}
            rows={visible.map((evaluation) => {
              const isPending = evaluation.pending_attempts > 0;
              const isGraded = evaluation.attempts > 0 && !isPending;

              return [
                <span key="evaluacion" className="block">
                  <span className="block font-medium">{evaluation.title}</span>
                  <span className="block text-[12px] text-muted-foreground">
                    {evaluation.subject_name}
                  </span>
                </span>,
                <span key="curso" className="text-muted-foreground">
                  {evaluation.course_name || "—"}
                </span>,
                <span key="entregas">
                  <span className="font-mono">{evaluation.attempts}</span>
                  {isPending ? (
                    <span className="ml-1.5 text-[12px] text-warning">
                      · {evaluation.pending_attempts} sin nota
                    </span>
                  ) : null}
                </span>,
                <span key="vence" className="text-muted-foreground">
                  {formatDate(evaluation.due_at)}
                </span>,
                <span key="preguntas">
                  <span className="font-mono">{evaluation.questions}</span>
                  <span className="ml-1.5 text-[12px] text-muted-foreground">preguntas</span>
                </span>,
                <span key="estado">
                  {isPending ? (
                    <StatusBadge tone="warning">Por calificar</StatusBadge>
                  ) : isGraded ? (
                    <StatusBadge tone="success">Calificada</StatusBadge>
                  ) : (
                    <StatusBadge tone="neutral">Sin entregas</StatusBadge>
                  )}
                </span>,
                <span key="acciones" className="flex items-center gap-3">
                  <Link
                    to="/docente/materia"
                    className="text-[13px] font-semibold text-primary hover:underline"
                  >
                    Ver
                  </Link>
                  {isPending ? (
                    <Link
                      to="/docente/materia"
                      className="text-[13px] font-semibold text-primary hover:underline"
                    >
                      Calificar {evaluation.pending_attempts}
                    </Link>
                  ) : null}
                </span>,
              ];
            })}
          />
        )}
      </SectionCard>

      <NewEvaluationDialog
        open={open}
        onClose={() => setOpen(false)}
        courseSubjects={myCourseSubjects.items}
        onCreate={async (input) => {
          await createEvaluation.mutateAsync(input);
          setOpen(false);
        }}
        pending={createEvaluation.isPending}
        error={createEvaluation.error?.message ?? null}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// The form of a new evaluation
// ---------------------------------------------------------------------------

/** One question of the evaluation that is being written. */
type QuestionDraft = {
  kind: EvaluationKind;
  prompt: string;
  options: string[];
  /** The index of the correct option, for a multiple-choice question. */
  correct: number;
  /** The correct value, for a true/false question. */
  boolean: boolean;
  /** The expected answer, for an open question. */
  modelAnswer: string;
  points: string;
};

function emptyQuestion(): QuestionDraft {
  return {
    kind: "multiple_choice",
    prompt: "",
    options: ["", ""],
    correct: 0,
    boolean: true,
    modelAnswer: "",
    points: "1",
  };
}

function NewEvaluationDialog({
  open,
  onClose,
  courseSubjects,
  onCreate,
  pending,
  error,
}: {
  open: boolean;
  onClose: () => void;
  courseSubjects: { id: string; course_name: string; subject_name: string }[];
  onCreate: (input: CreateEvaluationInput) => Promise<void>;
  pending: boolean;
  error: string | null;
}) {
  const [title, setTitle] = useState("");
  const [courseSubjectId, setCourseSubjectId] = useState("");
  const [description, setDescription] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [duration, setDuration] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([emptyQuestion()]);
  const [problem, setProblem] = useState<string | null>(null);

  const selected = courseSubjects.find((item) => item.id === courseSubjectId) ?? courseSubjects[0];

  function updateQuestion(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((current) =>
      current.map((question, questionIndex) =>
        questionIndex === index ? { ...question, ...patch } : question,
      ),
    );
  }

  function addQuestion() {
    setQuestions((current) => [...current, emptyQuestion()]);
  }

  function removeQuestion(index: number) {
    setQuestions((current) => current.filter((_, questionIndex) => questionIndex !== index));
  }

  /** The question as the API wants it, or null when it is not ready yet. */
  function toDraft(question: QuestionDraft): EvaluationQuestionDraft | null {
    const points = Number(question.points);
    if (!question.prompt.trim()) return null;
    if (!Number.isFinite(points) || points < 0) return null;

    if (question.kind === "multiple_choice") {
      const options = question.options.map((option) => option.trim());
      if (options.some((option) => option === "")) return null;
      if (!options[question.correct]) return null;
      return {
        kind: question.kind,
        prompt: question.prompt.trim(),
        options,
        points,
        answer: { closed_answer: question.correct },
      };
    }
    if (question.kind === "true_false") {
      return {
        kind: question.kind,
        prompt: question.prompt.trim(),
        options: null,
        points,
        answer: { closed_boolean: question.boolean },
      };
    }
    if (!question.modelAnswer.trim()) return null;
    return {
      kind: question.kind,
      prompt: question.prompt.trim(),
      options: null,
      points,
      answer: { model_answer: question.modelAnswer.trim() },
    };
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !selected) return;

    const drafts: EvaluationQuestionDraft[] = [];
    for (const question of questions) {
      const draft = toDraft(question);
      if (!draft) {
        setProblem("Completá el enunciado de cada pregunta, sus opciones y la respuesta correcta.");
        return;
      }
      drafts.push(draft);
    }
    setProblem(null);

    await onCreate({
      title: title.trim(),
      course_subject_id: selected.id,
      description: description.trim() || null,
      due_at: dueAt ? new Date(dueAt).toISOString() : null,
      duration_minutes: duration ? Number(duration) : null,
      questions: drafts,
    });

    setTitle("");
    setDescription("");
    setDueAt("");
    setDuration("");
    setQuestions([emptyQuestion()]);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nueva evaluación</DialogTitle>
          <DialogDescription>
            Es contenido tuyo: la ven solo tus estudiantes y ellos la responden dentro de la app.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <Field label="Título">
            <TextInput
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Eje: fracciones y operaciones"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Materia">
              <SelectInput
                value={selected?.id ?? ""}
                onChange={(event) => setCourseSubjectId(event.target.value)}
                disabled={courseSubjects.length === 0}
              >
                {courseSubjects.length === 0 ? <option value="">Sin materias</option> : null}
                {courseSubjects.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.subject_name} · {item.course_name}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <Field label="Vence">
              <TextInput
                type="date"
                value={dueAt}
                onChange={(event) => setDueAt(event.target.value)}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Duración en minutos"
              hint="El tiempo que tiene el estudiante para responder."
            >
              <TextInput
                type="number"
                min={1}
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                placeholder="45"
              />
            </Field>

            <Field label="Consigna">
              <TextArea
                rows={2}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Lo que el estudiante debe tener en cuenta"
              />
            </Field>
          </div>

          <fieldset className="space-y-3">
            <legend className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Preguntas
            </legend>

            {questions.map((question, index) => (
              <div key={index} className="space-y-3 rounded-idx border border-border p-3">
                <div className="grid gap-3 sm:grid-cols-[1fr_110px_auto]">
                  <Field label={`Pregunta ${index + 1}`}>
                    <TextArea
                      rows={2}
                      value={question.prompt}
                      onChange={(event) => updateQuestion(index, { prompt: event.target.value })}
                      placeholder="El enunciado que ve el estudiante"
                    />
                  </Field>

                  <Field label="Tipo">
                    <SelectInput
                      value={question.kind}
                      onChange={(event) =>
                        updateQuestion(index, { kind: event.target.value as EvaluationKind })
                      }
                    >
                      {Object.entries(KIND_LABELS).map(([kind, label]) => (
                        <option key={kind} value={kind}>
                          {label}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>

                  <div className="flex items-start pt-[22px]">
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Trash2}
                      onClick={() => removeQuestion(index)}
                      aria-label={`Quitar la pregunta ${index + 1}`}
                    />
                  </div>
                </div>

                {question.kind === "multiple_choice" ? (
                  <Field label="Opciones" hint="Marcá la opción correcta.">
                    <div className="space-y-2">
                      {question.options.map((option, optionIndex) => (
                        <div key={optionIndex} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${index}`}
                            checked={question.correct === optionIndex}
                            onChange={() => updateQuestion(index, { correct: optionIndex })}
                            aria-label={`Opción correcta ${optionIndex + 1}`}
                          />
                          <TextInput
                            value={option}
                            onChange={(event) =>
                              updateQuestion(index, {
                                options: question.options.map((current, currentIndex) =>
                                  currentIndex === optionIndex ? event.target.value : current,
                                ),
                              })
                            }
                            placeholder={`Opción ${optionIndex + 1}`}
                            aria-label={`Texto de la opción ${optionIndex + 1}`}
                          />
                        </div>
                      ))}
                      <Button
                        variant="outline"
                        size="xs"
                        icon={Plus}
                        onClick={() =>
                          updateQuestion(index, { options: [...question.options, ""] })
                        }
                      >
                        Agregar opción
                      </Button>
                    </div>
                  </Field>
                ) : question.kind === "true_false" ? (
                  <Field label="Respuesta correcta">
                    <SelectInput
                      value={question.boolean ? "true" : "false"}
                      onChange={(event) =>
                        updateQuestion(index, { boolean: event.target.value === "true" })
                      }
                    >
                      <option value="true">Verdadero</option>
                      <option value="false">Falso</option>
                    </SelectInput>
                  </Field>
                ) : (
                  <Field
                    label="Respuesta esperada"
                    hint="Se compara con la respuesta del estudiante para marcarla."
                  >
                    <TextArea
                      rows={2}
                      value={question.modelAnswer}
                      onChange={(event) =>
                        updateQuestion(index, { modelAnswer: event.target.value })
                      }
                      placeholder="Lo que el estudiante debe responder"
                    />
                  </Field>
                )}

                <Field label="Puntaje">
                  <TextInput
                    type="number"
                    min={0}
                    step="0.5"
                    value={question.points}
                    onChange={(event) => updateQuestion(index, { points: event.target.value })}
                  />
                </Field>
              </div>
            ))}

            <Button variant="outline" icon={Plus} onClick={addQuestion}>
              Agregar pregunta
            </Button>
          </fieldset>

          {problem ? (
            <p role="alert" className="text-[13px] text-destructive">
              {problem}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || !title.trim() || !selected}>
              {pending ? "Creando..." : "Crear evaluación"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
