// =============================================================================
// The grades of the submissions of the tasks.
// -----------------------------------------------------------------------------
// The list of tasks shows how many of the deliveries are already graded
// and what the average of those grades is. The deliveries of a task come
// one task at a time, so the hook reads them all at once with
// `useQueries`: a hook cannot be called in a loop.
//
// The key of each query is the one of `useTaskSubmissions`, so the
// subject panel and this list share the same cache.
// =============================================================================

import { useQueries } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { queryKeys } from "@/lib/storage/hooks";
import type { TaskSubmission } from "@/lib/storage/types";
import type { TaskSubmissionSummary, TaskSubmissionsResult } from "@/features/teacher/types";

/** The average of a list of grades, or null when the list is empty. */
function averageOf(scores: number[]): number | null {
  if (scores.length === 0) return null;
  return scores.reduce((total, score) => total + score, 0) / scores.length;
}

/** The summary of the deliveries of each task. */
export function useTaskSubmissionsSummary(taskIds: string[]): TaskSubmissionsResult {
  const results = useQueries({
    queries: taskIds.map((taskId) => ({
      queryKey: queryKeys.submissionsByTask(taskId),
      queryFn: () => api.get<TaskSubmission[]>("/v1/tasks/submissions", { task_id: taskId }),
    })),
  });

  const byTask: Record<string, TaskSubmissionSummary> = {};
  results.forEach((result, index) => {
    const taskId = taskIds[index];
    if (!taskId) return;
    const submissions = result.data ?? [];
    const scores = submissions
      .map((submission) => (submission.grade === null ? null : Number(submission.grade)))
      .filter((score): score is number => score !== null && Number.isFinite(score));
    byTask[taskId] = {
      graded: scores.length,
      total: submissions.length,
      average: averageOf(scores),
    };
  });

  return {
    byTask,
    isLoading: results.some((result) => result.isLoading),
  };
}
