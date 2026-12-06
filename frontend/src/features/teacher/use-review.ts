// The attempts of an evaluation, the answers of each attempt, the questions with their answer keys
// (only the teacher can read them) and the deliveries of a task. The last hook grades: it closes
// an attempt with the points of the open answers and the comment of the teacher.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import type {
  EvaluationAnswer,
  EvaluationAnswerKey,
  EvaluationAttempt,
  EvaluationQuestion,
} from "@/lib/api/types";
import type { TaskSubmission } from "@/lib/storage/types";

const reviewKeys = {
  attempts: (evaluationId: string) => ["review", "attempts", evaluationId] as const,
  answers: (attemptId: string) => ["review", "answers", attemptId] as const,
  questions: (evaluationId: string) => ["review", "questions", evaluationId] as const,
  answerKeys: (evaluationId: string) => ["review", "answer-keys", evaluationId] as const,
  submissions: (taskId: string) => ["review", "submissions", taskId] as const,
  allSubmissions: (schoolId: string | null) =>
    ["review", "submissions", "all", schoolId ?? "none"] as const,
  allAttempts: (schoolId: string | null) =>
    ["review", "attempts", "all", schoolId ?? "none"] as const,
};

/** The attempts of an evaluation: who answered it and how it ended. */
export function useEvaluationAttempts(evaluationId: string | null) {
  return useQuery({
    queryKey: reviewKeys.attempts(evaluationId ?? "none"),
    enabled: Boolean(evaluationId),
    queryFn: () =>
      api.get<EvaluationAttempt[]>("/v1/evaluations/attempts", {
        evaluation_id: evaluationId ?? undefined,
      }),
  });
}

/** The answers of one attempt: what the student answered, question by question. */
export function useAttemptAnswers(attemptId: string | null) {
  return useQuery({
    queryKey: reviewKeys.answers(attemptId ?? "none"),
    enabled: Boolean(attemptId),
    queryFn: () => api.get<EvaluationAnswer[]>(`/v1/evaluations/attempts/${attemptId}/answers`),
  });
}

/** The questions of an evaluation and the truth behind each one. */
export function useEvaluationQuestions(evaluationId: string | null) {
  const questions = useQuery({
    queryKey: reviewKeys.questions(evaluationId ?? "none"),
    enabled: Boolean(evaluationId),
    queryFn: () => api.get<EvaluationQuestion[]>(`/v1/evaluations/${evaluationId}/questions`),
  });

  const keys = useQuery({
    queryKey: reviewKeys.answerKeys(evaluationId ?? "none"),
    enabled: Boolean(evaluationId),
    queryFn: () => api.get<EvaluationAnswerKey[]>(`/v1/evaluations/${evaluationId}/answer-keys`),
  });

  return {
    questions: questions.data ?? [],
    keys: keys.data ?? [],
    isLoading: questions.isLoading || keys.isLoading,
  };
}

export function useTaskDeliveries(taskId: string | null) {
  return useQuery({
    queryKey: reviewKeys.submissions(taskId ?? "none"),
    enabled: Boolean(taskId),
    queryFn: () =>
      api.get<TaskSubmission[]>("/v1/tasks/submissions", { task_id: taskId ?? undefined }),
  });
}

/** Closes an attempt as graded: the server scores the closed questions, the teacher the open
 * ones. */
export function useGradeAttempt(evaluationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      attemptId: string;
      answers: {
        question_id: string;
        points_awarded: number;
        feedback: string | null;
      }[];
    }) =>
      api.patch(`/v1/evaluations/attempts/${input.attemptId}/grade`, {
        answers: input.answers,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: reviewKeys.attempts(evaluationId) });
      void qc.invalidateQueries({ queryKey: ["evaluations"] });
      // The grid of the course subject counts the graded attempts: without this, its "X of Y" and its
      // average stay old.
      void qc.invalidateQueries({ queryKey: ["grades", "attempts"] });
    },
  });
}

export type GradeAttemptResult = ReturnType<typeof useGradeAttempt>;
