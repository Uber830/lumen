// The student's evaluations.
// An evaluation is authored by a teacher on a course subject; the student takes
// the published ones. The answer keys reach the browser only when the teacher
// closed it: this sends answers and reads results, and never decides a grade.

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";

import type { CourseSubjectSummary } from "@/features/academics/types";
import { api } from "@/lib/api/client";
import type {
  Evaluation,
  EvaluationAnswer,
  EvaluationAnswerKey,
  EvaluationAttempt,
  EvaluationQuestion,
} from "@/lib/api/types";

const evaluationKeys = {
  list: (schoolId: string) => ["evaluations", "student", schoolId] as const,
  questions: (evaluationId: string) => ["evaluations", "questions", evaluationId] as const,
  answers: (attemptId: string) => ["evaluations", "answers", attemptId] as const,
  review: (attemptId: string) => ["evaluations", "review", attemptId] as const,
};

/** One evaluation, with the names of its course subject and my attempt. */
export type StudentEvaluation = Evaluation & {
  subject_name: string;
  course_name: string;
  attempt: EvaluationAttempt | null;
};

/** The evaluations the student may take, with their own attempt: the API hides the drafts and the
 *  attempts of others; the join only adds the names. */
export function useStudentEvaluations(
  schoolId: string | null,
  studentId: string | null,
): UseQueryResult<StudentEvaluation[], Error> {
  return useQuery({
    queryKey: schoolId ? evaluationKeys.list(schoolId) : ["evaluations", "student", "none"],
    enabled: !!schoolId && !!studentId,
    queryFn: async () => {
      const [evaluations, attempts, courseSubjects] = await Promise.all([
        api.get<Evaluation[]>("/v1/evaluations"),
        api.get<EvaluationAttempt[]>("/v1/evaluations/attempts"),
        api.get<CourseSubjectSummary[]>("/v1/academics/course-subjects"),
      ]);

      const labels = new Map(
        courseSubjects.map((courseSubject) => [courseSubject.id, courseSubject]),
      );
      const attemptsByEvaluation = new Map(
        attempts.map((attempt) => [attempt.evaluation_id, attempt]),
      );

      return evaluations.map((evaluation) => {
        const label = labels.get(evaluation.course_subject_id);
        return {
          ...evaluation,
          subject_name: label?.subject_name ?? "Materia",
          course_name: label?.course_name ?? "",
          attempt: attemptsByEvaluation.get(evaluation.id) ?? null,
        };
      });
    },
  });
}

/** The questions of an evaluation. They never carry the answer key. */
export function useEvaluationQuestions(
  evaluationId: string | null,
): UseQueryResult<EvaluationQuestion[], Error> {
  return useQuery({
    queryKey: evaluationId
      ? evaluationKeys.questions(evaluationId)
      : ["evaluations", "questions", "none"],
    enabled: !!evaluationId,
    queryFn: () => api.get<EvaluationQuestion[]>(`/v1/evaluations/${evaluationId}/questions`),
  });
}

/** The answers the student already saved in an attempt. */
export function useAttemptAnswers(
  attemptId: string | null,
): UseQueryResult<EvaluationAnswer[], Error> {
  return useQuery({
    queryKey: attemptId ? evaluationKeys.answers(attemptId) : ["evaluations", "answers", "none"],
    enabled: !!attemptId,
    queryFn: () => api.get<EvaluationAnswer[]>(`/v1/evaluations/attempts/${attemptId}/answers`),
  });
}

/** One question of the review: the question, the answer and the truth. */
export type AttemptReviewItem = {
  question: EvaluationQuestion;
  answer: EvaluationAnswer | null;
  /** The truth of the evaluation. It comes when the attempt is graded. */
  key: EvaluationAnswerKey | null;
};

/** The review of an attempt, read by the student who made it. */
type AttemptReview = {
  attempt: EvaluationAttempt;
  graded: boolean;
  items: AttemptReviewItem[];
};

/** The review of an attempt: the questions, what the student answered and the truth, which only
 *  comes once the attempt is graded. */
export function useAttemptReview(attemptId: string | null): UseQueryResult<AttemptReview, Error> {
  return useQuery({
    queryKey: attemptId ? evaluationKeys.review(attemptId) : ["evaluations", "review", "none"],
    enabled: !!attemptId,
    queryFn: () => api.get<AttemptReview>(`/v1/evaluations/attempts/${attemptId}/review`),
  });
}

/** Start an attempt. Idempotent on the server: a reload keeps the attempt the
 *  student already had. */
export function useStartEvaluationAttempt(): UseMutationResult<EvaluationAttempt, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (evaluationId: string) =>
      api.post<EvaluationAttempt>(`/v1/evaluations/${evaluationId}/attempts`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["evaluations"] });
    },
  });
}

/** The shape of an answer, one per question kind. */
export type EvaluationAnswerInput =
  | { kind: "multiple_choice"; index: number }
  | { kind: "multiple"; indexes: number[] }
  | { kind: "true_false"; value: boolean }
  | { kind: "open"; text: string };

/** The body the API expects for an answer: it takes exactly one of the four shapes, so the answer
 *  kind decides which one is sent. */
export function answerPayload(questionId: string, answer: EvaluationAnswerInput) {
  switch (answer.kind) {
    case "multiple_choice":
      return { question_id: questionId, closed_answer: answer.index };
    case "multiple":
      return { question_id: questionId, closed_options: answer.indexes };
    case "true_false":
      return { question_id: questionId, closed_boolean: answer.value };
    case "open":
      return { question_id: questionId, text_answer: answer.text };
  }
}

/** Save one answer of an attempt. */
export function useSaveEvaluationAnswer(): UseMutationResult<
  EvaluationAnswer,
  Error,
  { attemptId: string; questionId: string; answer: EvaluationAnswerInput }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ attemptId, questionId, answer }) =>
      api.post<EvaluationAnswer>(
        `/v1/evaluations/attempts/${attemptId}/answers`,
        answerPayload(questionId, answer),
      ),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: evaluationKeys.answers(vars.attemptId) });
    },
  });
}

/** Clear one answer of an attempt. */
export function useClearEvaluationAnswer(): UseMutationResult<
  void,
  Error,
  { attemptId: string; questionId: string }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ attemptId, questionId }) =>
      api.delete<void>(`/v1/evaluations/attempts/${attemptId}/answers/${questionId}`),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: evaluationKeys.answers(vars.attemptId) });
    },
  });
}

/** Submit an attempt. The backend scores it and returns the score. */
export function useSubmitEvaluationAttempt(): UseMutationResult<EvaluationAttempt, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attemptId: string) =>
      api.post<EvaluationAttempt>(`/v1/evaluations/attempts/${attemptId}/submit`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["evaluations"] });
    },
  });
}

/** The answer of a question, as it was stored. */
export function answerFromRow(row: EvaluationAnswer): EvaluationAnswerInput | null {
  if (row.closed_options !== null && row.closed_options !== undefined) {
    return { kind: "multiple", indexes: [...row.closed_options] };
  }
  if (row.closed_answer !== null && row.closed_answer !== undefined) {
    return { kind: "multiple_choice", index: Number(row.closed_answer) };
  }
  if (row.closed_boolean !== null && row.closed_boolean !== undefined) {
    return { kind: "true_false", value: row.closed_boolean };
  }
  if (row.text_answer !== null && row.text_answer !== undefined && row.text_answer !== "") {
    return { kind: "open", text: row.text_answer };
  }
  return null;
}
