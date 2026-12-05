// The grades of the submissions of the tasks.
// The list of tasks shows how many deliveries are graded and the average of those grades. The
// deliveries come one task at a time, so the hook reads them all with `useQueries`: a hook
// cannot be called in a loop. All use `queryKeys.submissionsByTask`, so the cache is shared.

import { useQueries } from "@tanstack/react-query";

import type { TaskSubmissionSummary, TaskSubmissionsResult } from "@/features/teacher/types";
import { api } from "@/lib/api/client";
import { queryKeys } from "@/lib/storage/hooks";
import type { TaskSubmission } from "@/lib/storage/types";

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
