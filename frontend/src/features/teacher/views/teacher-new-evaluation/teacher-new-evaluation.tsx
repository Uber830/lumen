// The module of creation of an evaluation.
// A page of its own, like the module of the task, because an evaluation has questions. Three
// columns: the data of the evaluation (title, course, due date, consignas, rubric), the index
// of the questions, and the editor of the question that is being written.

import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { Check, Medal } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Callout, CreationHead } from "@/components/ui-kit";
import {
  emptyQuestion,
  questionComplete,
  type QuestionDraft,
} from "@/features/teacher/evaluation-draft";
import { useCreateEvaluation } from "@/features/teacher/use-evaluations";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import type { EvaluationKind } from "@/lib/api/types";

import { tomorrowISO, todayStart } from "./dates";
import { EvaluationDataColumn } from "./evaluation-data-column";
import { QuestionEditorColumn } from "./question-editor-column";
import { QuestionIndexColumn } from "./question-index-column";
import { QuestionPreviewDialog } from "./question-preview-dialog";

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

    await navigate({ to: "/docente/llms", search: { seccion: "evaluaciones" } });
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
      <CreationHead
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
            <Button
              variant="ghost"
              onClick={() => navigate({ to: "/docente/llms", search: { seccion: "evaluaciones" } })}
            >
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
        {/* Column 1: the data of the evaluation */}
        <EvaluationDataColumn
          title={title}
          setTitle={setTitle}
          effectiveCourseSubjectId={effectiveCourseSubjectId}
          setCourseSubjectId={setCourseSubjectId}
          courses={courses}
          dueAt={dueAt}
          setDueAt={setDueAt}
          duration={duration}
          setDuration={setDuration}
          rubrica={rubrica}
          setRubrica={setRubrica}
        />

        {/* Column 2: the index of questions */}
        <QuestionIndexColumn
          questions={questions}
          picked={picked}
          setPicked={setPicked}
          addQuestion={addQuestion}
        />

        {/* Column 3: the editor of the question */}
        <QuestionEditorColumn
          current={current}
          picked={picked}
          setPreview={setPreview}
          duplicateQuestion={duplicateQuestion}
          removeQuestion={removeQuestion}
          updateQuestion={updateQuestion}
          addQuestion={addQuestion}
        />
      </div>

      <QuestionPreviewDialog preview={preview} setPreview={setPreview} current={current} />
    </>
  );
}
