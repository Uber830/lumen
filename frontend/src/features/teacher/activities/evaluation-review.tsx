// =============================================================================
// The review of an evaluation.
// -----------------------------------------------------------------------------
// The teacher reads the evaluation as the student answered it: the
// question, what the student chose or wrote, and what the truth was.
//
// The sheet is paged two questions at a time, the way a page of paper
// is read: one question, its answer and the truth, before the next.
//
// The foot of the sheet is where the work becomes a grade: the closed
// questions are scored by the server against the keys, and the open
// ones are the teacher's, so the dialog asks for the points of each
// open answer and closes the attempt.
// =============================================================================

import { AlertTriangle, Check, ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Callout, Chip } from "@/components/ui-kit";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import { MathText } from "@/features/math/math-text";
import { ReviewSheet, type ReviewStudent } from "@/features/teacher/activities/review-sheet";
import { REVIEW_STATE_LABEL } from "@/features/teacher/activities/review-state";
import { useCourseRoster } from "@/features/teacher/use-course-roster";
import {
  useAttemptAnswers,
  useEvaluationAttempts,
  useEvaluationQuestions,
  useGradeAttempt,
} from "@/features/teacher/use-review";
import type { EvaluationAnswerKey, EvaluationQuestion } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/**
 * The note, as the app writes the numbers.
 *
 * The server sends the score as it is stored ("7.00"), and nobody
 * reads a note with the zeros of the database at its side.
 */
function gradeLabel(score: number | string | null | undefined): string {
  if (score === null || score === undefined) return "—";
  const value = Number(score);
  return Number.isNaN(value) ? "—" : String(value);
}

/** How many questions are read on a page of the sheet. */
const QUESTIONS_PER_PAGE = 2;

export function EvaluationReview({
  open,
  onClose,
  evaluationId,
  evaluationTitle,
  courseId,
  courseLabel,
  schoolId,
  description,
}: {
  open: boolean;
  onClose: () => void;
  evaluationId: string;
  evaluationTitle: string;
  courseId: string;
  courseLabel: string;
  schoolId: string;
  /** The rubric of the evaluation, as the teacher wrote it. */
  description: string | null;
}) {
  const attempts = useEvaluationAttempts(open ? evaluationId : null);
  const { questions, keys } = useEvaluationQuestions(open ? evaluationId : null);
  const roster = useCourseRoster(schoolId, courseId);
  const gradeAttempt = useGradeAttempt(evaluationId);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pages, setPages] = useState<Record<string, number>>({});
  const [grading, setGrading] = useState(false);
  const [points, setPoints] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [gradeError, setGradeError] = useState<string | null>(null);

  // The students who answered the evaluation: those are the ones with
  // work to read. The ones that never opened it are counted apart.
  const students: ReviewStudent[] = useMemo(() => {
    const names = new Map(roster.students.map((student) => [student.studentId, student.name]));
    return (attempts.data ?? [])
      .filter((item) => names.has(item.student_id))
      .map((item) => {
        const graded = item.status === "graded" || item.graded_at !== null;
        return {
          id: item.student_id,
          name: names.get(item.student_id) ?? "Estudiante",
          state: graded ? ("graded" as const) : ("pending" as const),
          detail: graded && item.score !== null ? gradeLabel(item.score) : undefined,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [attempts.data, roster.students]);

  // The student on the sheet: the one the teacher picked, or, while the
  // teacher has not picked anyone, the first one with work waiting.
  const studentId = useMemo(() => {
    if (selectedId && students.some((student) => student.id === selectedId)) return selectedId;
    const first = students.find((student) => student.state === "pending") ?? students[0];
    return first?.id ?? null;
  }, [selectedId, students]);

  const attempt = useMemo(
    () => (attempts.data ?? []).find((item) => item.student_id === studentId) ?? null,
    [attempts.data, studentId],
  );

  const answers = useAttemptAnswers(open && attempt ? attempt.id : null);

  // Cada estudiante recuerda la página en la que quedó: al cambiar de
  // estudiante, la hoja vuelve a donde ese último la dejó.
  const page = (studentId ? pages[studentId] : 0) ?? 0;
  const goToPage = (value: number) => {
    if (!studentId) return;
    setPages((previous) => ({ ...previous, [studentId]: value }));
  };

  const pageCount = Math.max(1, Math.ceil(questions.length / QUESTIONS_PER_PAGE));
  const currentPage = Math.min(page, pageCount - 1);
  const shown = questions.slice(
    currentPage * QUESTIONS_PER_PAGE,
    currentPage * QUESTIONS_PER_PAGE + QUESTIONS_PER_PAGE,
  );

  const answerByQuestion = useMemo(
    () => new Map((answers.data ?? []).map((answer) => [answer.question_id, answer])),
    [answers.data],
  );

  const withoutOpening = Math.max(0, roster.students.length - students.length);
  const student = students.find((item) => item.id === studentId) ?? null;
  const alreadyGraded = attempt?.status === "graded" || attempt?.graded_at !== null;

  // The open questions of this evaluation: the ones the teacher grades.
  const openQuestions = useMemo(
    () => questions.filter((question) => question.kind === "open"),
    [questions],
  );

  /** Open the note of the attempt that is being read. */
  function openGrade() {
    const initial: Record<string, string> = {};
    const initialFeedback: Record<string, string> = {};
    for (const question of openQuestions) {
      const answer = answerByQuestion.get(question.id);
      initial[question.id] =
        answer?.points_awarded !== null && answer?.points_awarded !== undefined
          ? String(answer.points_awarded)
          : "";
      initialFeedback[question.id] = answer?.feedback ?? "";
    }
    setPoints(initial);
    setFeedback(initialFeedback);
    setGradeError(null);
    setGrading(true);
  }

  /** Save the points of the open answers and close the attempt. */
  async function saveGrade() {
    if (!attempt) return;

    // The points of every open question have to be numbers: a note
    // that is not a number cannot be saved, and the teacher is told
    // why instead of watching nothing happen.
    const scored = openQuestions.map((question) => ({
      question_id: question.id,
      value: Number(points[question.id]?.trim().replace(",", ".") || 0),
    }));
    const invalid = scored.find((item) => !Number.isFinite(item.value) || item.value < 0);
    if (invalid) {
      setGradeError("Los puntos de cada pregunta tienen que ser números mayores o iguales a cero.");
      return;
    }
    setGradeError(null);

    const payload = scored.map((item) => ({
      question_id: item.question_id,
      points_awarded: item.value,
      feedback: feedback[item.question_id]?.trim() || null,
    }));

    try {
      await gradeAttempt.mutateAsync({ attemptId: attempt.id, answers: payload });
    } catch {
      setGradeError("No se pudo guardar la nota. Intenta de nuevo.");
      return;
    }
    setGrading(false);
    // The sheet stays on the student that was just graded: the teacher
    // reads the note they gave before moving on to the next one.
    setSelectedId(attempt.student_id);
  }

  return (
    <>
      <ReviewSheet
        open={open}
        onClose={onClose}
        title={evaluationTitle}
        kind="Evaluación"
        state={
          students.length === 0
            ? "Sin entregas"
            : students.some((item) => item.state === "pending")
              ? REVIEW_STATE_LABEL.pending
              : REVIEW_STATE_LABEL.graded
        }
        courseLabel={courseLabel}
        students={students}
        currentId={studentId}
        onSelectStudent={setSelectedId}
        consignas={
          description ? (
            <Callout tone="success" icon={Check}>
              {description}
            </Callout>
          ) : null
        }
        sheetNote={
          <>
            <span className="font-mono text-[10.8px] uppercase tracking-[0.16em] text-muted-foreground">
              Hoja {currentPage + 1} de {pageCount}
            </span>
            <span className="text-[12.4px] text-muted-foreground">
              {student ? `${student.name} · ${courseLabel}` : "Sin estudiante"}
            </span>
          </>
        }
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cerrar
            </Button>
            {attempt ? (
              <Button
                variant={alreadyGraded ? "outline" : "primary"}
                icon={alreadyGraded ? Pencil : Check}
                onClick={openGrade}
              >
                {alreadyGraded
                  ? `Editar la nota de ${student?.name ?? "el estudiante"}`
                  : `Calificar a ${student?.name ?? "el estudiante"}`}
              </Button>
            ) : (
              <Button variant="outline" icon={AlertTriangle} disabled>
                Este estudiante no respondió
              </Button>
            )}
          </>
        }
      >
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
      </ReviewSheet>

      {/* La nota: los puntos de cada respuesta abierta. */}
      <Dialog open={grading} onOpenChange={setGrading}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {alreadyGraded ? "Editar la nota de" : "Calificar a"}{" "}
              {student?.name ?? "el estudiante"}
            </DialogTitle>
            <DialogDescription>
              Las preguntas de opción múltiple y de verdadero o falso ya están corregidas por el
              servidor. Acá van los puntos de las abiertas; el comentario lo lee el estudiante.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            {openQuestions.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                Esta evaluación no tiene preguntas abiertas: el servidor ya corrigió las cerradas.
                Al guardar la nota, el intento queda cerrado con ese resultado.
              </p>
            ) : null}

            {openQuestions.map((question, index) => (
              <div key={question.id} className="grid gap-2">
                <p className="text-[13px] font-medium">
                  {question.position ? `Pregunta ${question.position}` : `Pregunta ${index + 1}`} ·{" "}
                  <span className="font-mono text-[11.5px] text-muted-foreground">
                    {question.points} pts
                  </span>
                </p>
                <p className="text-[12.8px] text-muted-foreground">
                  <MathText text={question.prompt} />
                </p>

                <div className="grid gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                  <TextInput
                    type="number"
                    min={0}
                    max={question.points}
                    step="0.5"
                    value={points[question.id] ?? ""}
                    onChange={(event) => {
                      setPoints((previous) => ({ ...previous, [question.id]: event.target.value }));
                      setGradeError(null);
                    }}
                    placeholder={`0 a ${question.points}`}
                    aria-label={`Puntos de la pregunta ${question.position ?? index + 1}`}
                  />
                  <TextArea
                    rows={2}
                    value={feedback[question.id] ?? ""}
                    onChange={(event) =>
                      setFeedback((previous) => ({
                        ...previous,
                        [question.id]: event.target.value,
                      }))
                    }
                    placeholder="Comentario para el estudiante"
                  />
                </div>
              </div>
            ))}
          </div>

          {gradeError ? (
            <p role="alert" className="text-[12.8px] text-destructive">
              {gradeError}
            </p>
          ) : null}

          {gradeAttempt.isError ? (
            <p role="alert" className="text-[12.8px] text-destructive">
              {gradeAttempt.error.message}
            </p>
          ) : null}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setGrading(false)}>
              Cancelar
            </Button>
            <Button icon={Check} onClick={() => void saveGrade()} disabled={gradeAttempt.isPending}>
              Guardar la nota
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * One question of the sheet: the enunciado, what the student answered
 * and what the truth was.
 */
function QuestionUnit({
  question,
  answer,
  key_,
}: {
  question: EvaluationQuestion;
  answer:
    | {
        closed_answer: number | null;
        closed_boolean: boolean | null;
        text_answer: string | null;
        closed_options?: number[] | null;
        points_awarded?: number | string | null;
        feedback?: string | null;
      }
    | undefined;
  key_: EvaluationAnswerKey | undefined;
}) {
  const studentAnswer = readAnswer(question, answer);
  const truth = readKey(question, key_);
  const correct = studentAnswer === null ? null : studentAnswer === truth;

  return (
    <section
      className={cn(
        "mb-3 rounded-idx border p-3",
        correct === false ? "border-destructive/35" : "border-border",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium">
          {question.position ? `Pregunta ${question.position}` : "Pregunta"}
        </p>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11.5px] text-muted-foreground">
            {question.points} pts
          </span>
          <Chip tone={correct === null ? "warn" : correct ? "ok" : "danger"}>
            {correct === null ? "Sin responder" : correct ? "Correcta" : "Incorrecta"}
          </Chip>
        </div>
      </div>

      <p className="mb-3 text-[13.4px] leading-relaxed text-foreground/90">
        <MathText text={question.prompt} />
      </p>

      <div className="grid gap-2">
        <div
          className={cn(
            "rounded-idx border px-3 py-2",
            correct === false ? "border-destructive/30 bg-destructive-soft" : "border-border",
          )}
        >
          <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
            Respondió el estudiante
          </p>
          <p className="text-[13.2px]">
            {studentAnswer === null ? (
              <span className="text-muted-foreground">Sin responder</span>
            ) : (
              <MathText text={studentAnswer} />
            )}
          </p>
        </div>

        <div className="rounded-idx border border-success/30 bg-success-soft px-3 py-2">
          <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
            Respuesta correcta
          </p>
          <p className="text-[13.2px]">
            {truth === null ? (
              <span className="text-muted-foreground">Sin clave</span>
            ) : (
              <MathText text={truth} />
            )}
          </p>
        </div>

        {answer?.feedback ? (
          <div className="rounded-idx border border-border bg-muted/30 px-3 py-2">
            <p className="mb-0.5 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
              Tu comentario
            </p>
            <p className="text-[13.2px]">{answer.feedback}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** What the student answered, in words. */
function readAnswer(
  question: EvaluationQuestion,
  answer:
    | {
        closed_answer: number | null;
        closed_boolean: boolean | null;
        text_answer: string | null;
        closed_options?: number[] | null;
      }
    | undefined,
): string | null {
  if (!answer) return null;

  if (question.kind === "multiple_choice") {
    if (answer.closed_answer === null) return null;
    const option = question.options?.[answer.closed_answer];
    return option
      ? `${LETTERS[answer.closed_answer] ?? answer.closed_answer + 1}. ${option}`
      : `Opción ${answer.closed_answer + 1}`;
  }

  if (question.kind === "multiple") {
    // The set is read in the order of the options, so the answer of the
    // student and the truth can be compared as they are written.
    const marked = [...(answer.closed_options ?? [])].sort((a, b) => a - b);
    if (marked.length === 0) return null;
    return marked
      .map((index) => {
        const option = question.options?.[index];
        return option ? `${LETTERS[index] ?? index + 1}. ${option}` : `Opción ${index + 1}`;
      })
      .join("  ·  ");
  }

  if (question.kind === "true_false") {
    if (answer.closed_boolean === null) return null;
    return answer.closed_boolean ? "Verdadero" : "Falso";
  }

  return answer.text_answer?.trim() ? answer.text_answer.trim() : null;
}

/** The truth behind the question, in words. */
function readKey(
  question: EvaluationQuestion,
  key: EvaluationAnswerKey | undefined,
): string | null {
  if (!key) return null;

  if (question.kind === "multiple_choice") {
    if (key.closed_answer === null) return null;
    const option = question.options?.[key.closed_answer];
    return option
      ? `${LETTERS[key.closed_answer] ?? key.closed_answer + 1}. ${option}`
      : `Opción ${key.closed_answer + 1}`;
  }

  if (question.kind === "multiple") {
    const right = [...(key.closed_options ?? [])].sort((a, b) => a - b);
    if (right.length === 0) return null;
    return right
      .map((index) => {
        const option = question.options?.[index];
        return option ? `${LETTERS[index] ?? index + 1}. ${option}` : `Opción ${index + 1}`;
      })
      .join("  ·  ");
  }

  if (question.kind === "true_false") {
    if (key.closed_boolean === null) return null;
    return key.closed_boolean ? "Verdadero" : "Falso";
  }

  return key.model_answer?.trim() ? key.model_answer.trim() : null;
}
