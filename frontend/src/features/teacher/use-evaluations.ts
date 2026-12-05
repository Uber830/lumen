// The evaluations of a teacher.
// The evaluation itself, the attempts of the students and how many questions it has. The
// answer keys never reach this module: the backend scores the closed questions on submit and
// the teacher grades the open ones. The questions are read all at once with `useQueries`.

import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { useMemo } from "react";

import { useCourseSubjects } from "@/features/academics/hooks";
import type {
  CreateEvaluationInput,
  TeacherEvaluation,
  TeacherEvaluationsResult,
} from "@/features/teacher/types";
import { api } from "@/lib/api/client";
import type { Evaluation, EvaluationAttempt, EvaluationQuestion } from "@/lib/api/types";

const teacherEvaluationKeys = {
  list: (schoolId: string | null) => ["evaluations", "teacher", schoolId ?? "none"] as const,
  attempts: (schoolId: string | null) =>
    ["evaluations", "teacher", "attempts", schoolId ?? "none"] as const,
  questions: (evaluationId: string) => ["evaluations", "questions", evaluationId] as const,
};

/** True when the attempt of a student already carries the teacher's grade. */
function isGraded(attempt: EvaluationAttempt): boolean {
  return attempt.status === "graded" || attempt.graded_at !== null;
}

/**
 * The evaluations of the teacher with their attempt numbers; the server already scopes the list.
 */
export function useTeacherEvaluations(schoolId: string | null): TeacherEvaluationsResult {
  const evaluations = useQuery({
    queryKey: teacherEvaluationKeys.list(schoolId),
    enabled: Boolean(schoolId),
    queryFn: () => api.get<Evaluation[]>("/v1/evaluations"),
  });

  const attempts = useQuery({
    queryKey: teacherEvaluationKeys.attempts(schoolId),
    enabled: Boolean(schoolId),
    queryFn: () => api.get<EvaluationAttempt[]>("/v1/evaluations/attempts"),
  });

  const courseSubjects = useCourseSubjects(schoolId);

  const evaluationIds = useMemo(
    () => (evaluations.data ?? []).map((evaluation) => evaluation.id),
    [evaluations.data],
  );

  const questionQueries = useQueries({
    queries: evaluationIds.map((evaluationId) => ({
      queryKey: teacherEvaluationKeys.questions(evaluationId),
      queryFn: () => api.get<EvaluationQuestion[]>(`/v1/evaluations/${evaluationId}/questions`),
    })),
  });

  const items = useMemo<TeacherEvaluation[]>(() => {
    const rows = evaluations.data ?? [];
    if (rows.length === 0) return [];

    const labels = new Map(
      (courseSubjects.data ?? []).map((courseSubject) => [courseSubject.id, courseSubject]),
    );

    // The attempts of the school come in one list: only the ones of these
    // evaluations are ours.
    const attemptsByEvaluation = new Map<string, EvaluationAttempt[]>();
    for (const attempt of attempts.data ?? []) {
      const list = attemptsByEvaluation.get(attempt.evaluation_id) ?? [];
      list.push(attempt);
      attemptsByEvaluation.set(attempt.evaluation_id, list);
    }

    return rows.map((evaluation, index) => {
      const label = labels.get(evaluation.course_subject_id);
      const own = attemptsByEvaluation.get(evaluation.id) ?? [];
      const graded = own.filter(isGraded).length;
      return {
        ...evaluation,
        course_name: label?.course_name ?? "",
        subject_name: label?.subject_name ?? "",
        attempts: own.length,
        graded_attempts: graded,
        pending_attempts: own.length - graded,
        questions: (questionQueries[index]?.data ?? []).length,
      };
    });
  }, [evaluations.data, attempts.data, courseSubjects.data, questionQueries]);

  return {
    items,
    isLoading: evaluations.isLoading || attempts.isLoading || courseSubjects.isLoading,
    isError: evaluations.isError || attempts.isError || courseSubjects.isError,
    error:
      (evaluations.error as Error | null) ??
      (attempts.error as Error | null) ??
      (courseSubjects.error as Error | null),
  };
}

/** Creates the evaluation, its questions and its answer keys in three sequential API steps. */
export function useCreateEvaluation(
  schoolId: string,
): UseMutationResult<Evaluation, Error, CreateEvaluationInput> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input) => {
      const evaluation = await api.post<Evaluation>("/v1/evaluations", {
        title: input.title,
        course_subject_id: input.course_subject_id,
        description: input.description ?? null,
        due_at: input.due_at ?? null,
        duration_minutes: input.duration_minutes ?? null,
        is_published: input.is_published ?? true,
      });

      for (const question of input.questions) {
        const created = await api.post<EvaluationQuestion>(
          `/v1/evaluations/${evaluation.id}/questions`,
          {
            kind: question.kind,
            prompt: question.prompt,
            options: question.options ?? null,
            points: question.points,
          },
        );
        await api.put(`/v1/evaluations/${evaluation.id}/answer-keys`, {
          question_id: created.id,
          ...question.answer,
          points: question.points,
        });
      }

      return evaluation;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["evaluations"] });
      void qc.invalidateQueries({ queryKey: teacherEvaluationKeys.list(schoolId) });
    },
  });
}
