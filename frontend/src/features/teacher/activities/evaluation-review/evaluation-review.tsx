// The review of an evaluation.
// The teacher reads it as the student answered it, two questions per page: question, answer,
// truth. The foot grades: the server scores the closed questions, the teacher the open ones,
// and the attempt is closed.

import { AlertTriangle, Check, Pencil } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Callout } from "@/components/ui-kit";
import { ReviewSheet, type ReviewStudent } from "@/features/teacher/activities/review-sheet";
import { REVIEW_STATE_LABEL } from "@/features/teacher/activities/review-state";
import { useCourseRoster } from "@/features/teacher/use-course-roster";
import {
  useAttemptAnswers,
  useEvaluationAttempts,
  useEvaluationQuestions,
  useGradeAttempt,
} from "@/features/teacher/use-review";

import { GradeDialog } from "./grade-dialog";
import { gradeLabel } from "./grade-label";
import { SheetContent } from "./sheet-content";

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

  // Each student keeps the page they left: switching student brings the
  // sheet back to where that one left it.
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
        <SheetContent
          students={students}
          withoutOpening={withoutOpening}
          attempt={attempt}
          answerByQuestion={answerByQuestion}
          shown={shown}
          keys={keys}
          questions={questions}
          pageCount={pageCount}
          currentPage={currentPage}
          goToPage={goToPage}
        />
      </ReviewSheet>

      {/* The note: the points of every open answer. */}
      <GradeDialog
        grading={grading}
        setGrading={setGrading}
        alreadyGraded={alreadyGraded}
        student={student}
        openQuestions={openQuestions}
        points={points}
        setPoints={setPoints}
        feedback={feedback}
        setFeedback={setFeedback}
        gradeError={gradeError}
        setGradeError={setGradeError}
        gradeAttempt={gradeAttempt}
        saveGrade={saveGrade}
      />
    </>
  );
}
