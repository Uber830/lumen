// The student's evaluation runner.
// One question at a time, a clock, and the answers saved to the backend as they
// go. The scoring is not here: the backend compares the answers with the keys
// and returns the score, and the browser only shows what the API tells it.

import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { PageHeader, SectionCard } from "@/components/ui-kit";
import { formatCountdown, useCountdown } from "@/features/student/use-countdown";
import {
  answerFromRow,
  useAttemptAnswers,
  useClearEvaluationAnswer,
  useEvaluationQuestions,
  useSaveEvaluationAnswer,
  useStartEvaluationAttempt,
  useSubmitEvaluationAttempt,
  type EvaluationAnswerInput,
  type StudentEvaluation,
} from "@/features/student/use-evaluations";
import type { EvaluationAttempt } from "@/lib/api/types";
import { cn } from "@/lib/utils";

import { EvaluationResult } from "./evaluation-result";
import { QuestionCard } from "./question-card";
import { QuestionIndex } from "./question-index";

export function EvaluationRunner({
  evaluation,
  onExit,
}: {
  evaluation: StudentEvaluation;
  onExit: () => void;
}) {
  const start = useStartEvaluationAttempt();
  // The attempt the student already had, if any: the list knows it, and
  // a student who reopens an evaluation keeps the answers they saved.
  const [attempt, setAttempt] = useState<EvaluationAttempt | null>(evaluation.attempt);

  // Starting is idempotent on the server: the student keeps the
  // attempt they already had. The guard keeps the page from asking
  // twice when it is mounted two times.
  const { mutate: startAttempt } = start;
  const started = useRef(false);
  useEffect(() => {
    if (started.current || attempt) return;
    started.current = true;
    startAttempt(evaluation.id, { onSuccess: setAttempt });
  }, [evaluation.id, startAttempt, attempt]);

  const questions = useEvaluationQuestions(attempt ? evaluation.id : null);
  const savedAnswers = useAttemptAnswers(attempt?.id ?? null);
  const save = useSaveEvaluationAnswer();
  const clear = useClearEvaluationAnswer();
  const submit = useSubmitEvaluationAttempt();

  const [answers, setAnswers] = useState<Record<string, EvaluationAnswerInput>>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<EvaluationAttempt | null>(null);
  const submittedRef = useRef(false);

  // The answers of an attempt that was already in progress.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !savedAnswers.data) return;
    seeded.current = true;
    const restored: Record<string, EvaluationAnswerInput> = {};
    for (const row of savedAnswers.data) {
      const answer = answerFromRow(row);
      if (answer) restored[row.question_id] = answer;
    }
    setAnswers(restored);
  }, [savedAnswers.data]);

  function handleSubmit() {
    if (!attempt || submittedRef.current) return;
    submittedRef.current = true;

    // The text of an open question is saved when the field loses the
    // focus. It is saved again here, so the last thing the student
    // typed is never lost when the clock runs out.
    const pending = question?.kind === "open" ? answers[question.id] : undefined;

    const finish = async () => {
      if (pending?.kind === "open" && pending.text.trim()) {
        await save.mutateAsync({
          attemptId: attempt.id,
          questionId: question.id,
          answer: pending,
        });
      }
      const graded = await submit.mutateAsync(attempt.id);
      setResult(graded);
    };

    finish().catch(() => {
      // A failed submission can be retried.
      submittedRef.current = false;
    });
  }

  // A failed submission can be retried.
  useEffect(() => {
    if (submit.isError) submittedRef.current = false;
  }, [submit.isError]);

  const durationSeconds = evaluation.duration_minutes ? evaluation.duration_minutes * 60 : null;
  const remaining = useCountdown({
    startedAt: attempt?.started_at ?? null,
    durationSeconds,
    onExpire: handleSubmit,
  });

  const list = questions.data ?? [];
  const question = list[index];

  function choose(answer: EvaluationAnswerInput) {
    if (!attempt || !question) return;
    setAnswers((previous) => ({ ...previous, [question.id]: answer }));
    save.mutate({ attemptId: attempt.id, questionId: question.id, answer });
  }

  function chooseOption(optionIndex: number) {
    if (!question) return;
    const current = answers[question.id];
    if (current?.kind === "multiple_choice" && current.index === optionIndex) {
      removeAnswer();
      return;
    }
    choose({ kind: "multiple_choice", index: optionIndex });
  }

  /** A question with several correct answers: the student marks the options they think are right,
   *  and the whole set is saved every time one of them changes. */
  function chooseMultiple(optionIndex: number) {
    if (!question) return;
    const current = answers[question.id];
    const marked = current?.kind === "multiple" ? current.indexes : [];
    const next = marked.includes(optionIndex)
      ? marked.filter((index) => index !== optionIndex)
      : [...marked, optionIndex].sort((a, b) => a - b);
    // The API does not take an empty set of options: when the student
    // unmarks the last one, the answer is cleared instead.
    if (next.length === 0) {
      removeAnswer();
      return;
    }
    choose({ kind: "multiple", indexes: next });
  }

  function chooseBoolean(value: boolean) {
    if (!question) return;
    const current = answers[question.id];
    if (current?.kind === "true_false" && current.value === value) {
      removeAnswer();
      return;
    }
    choose({ kind: "true_false", value });
  }

  function saveText(text: string) {
    if (!question) return;
    setAnswers((previous) => ({ ...previous, [question.id]: { kind: "open", text } }));
  }

  function commitText(text: string) {
    if (!attempt || !question) return;
    save.mutate({
      attemptId: attempt.id,
      questionId: question.id,
      answer: { kind: "open", text },
    });
  }

  function removeAnswer() {
    if (!attempt || !question) return;
    setAnswers((previous) => {
      const next = { ...previous };
      delete next[question.id];
      return next;
    });
    clear.mutate({ attemptId: attempt.id, questionId: question.id });
  }

  if (start.isError) {
    return (
      <SectionCard title="No se pudo iniciar la evaluación">
        <p role="alert" className="text-sm text-destructive">
          {start.error.message}
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-lg border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
        >
          Volver
        </button>
      </SectionCard>
    );
  }

  if (result) {
    return <EvaluationResult attempt={result} onExit={onExit} />;
  }

  return (
    <>
      <PageHeader
        title={evaluation.title}
        subtitle={`${evaluation.subject_name} · ${evaluation.course_name}`}
        actions={
          durationSeconds ? (
            <span
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold",
                remaining !== null && remaining <= 60
                  ? "bg-destructive-soft text-destructive"
                  : "bg-warning-soft text-warning-foreground",
              )}
            >
              Tiempo: {formatCountdown(remaining)}
            </span>
          ) : null
        }
      />

      {questions.isLoading || !attempt ? (
        <SectionCard>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Preparando la evaluación...
          </p>
        </SectionCard>
      ) : questions.error ? (
        <SectionCard title="No se pudieron cargar las preguntas">
          <p role="alert" className="text-sm text-destructive">
            {questions.error.message}
          </p>
        </SectionCard>
      ) : !question ? (
        <SectionCard title="Esta evaluación no tiene preguntas">
          <p className="text-sm text-muted-foreground">
            Habla con tu docente para que agregue las preguntas.
          </p>
        </SectionCard>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
          <QuestionCard
            index={index}
            list={list}
            question={question}
            answers={answers}
            chooseOption={chooseOption}
            chooseMultiple={chooseMultiple}
            chooseBoolean={chooseBoolean}
            saveText={saveText}
            commitText={commitText}
            removeAnswer={removeAnswer}
            handleSubmit={handleSubmit}
            setIndex={setIndex}
            save={save}
            submit={submit}
          />

          <QuestionIndex
            list={list}
            answers={answers}
            index={index}
            setIndex={setIndex}
            onExit={onExit}
          />
        </div>
      )}
    </>
  );
}
