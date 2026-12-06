// Content items come one course subject at a time, so the hook reads them all with
// `useQueries`: a hook cannot be called in a loop. Each query uses the key of
// `useContentItems`, so the cache is shared.

import { useQueries } from "@tanstack/react-query";

import type { ContentCountsResult } from "@/features/teacher/types";
import { api } from "@/lib/api/client";
import { queryKeys } from "@/lib/storage/hooks";
import type { ContentItem } from "@/lib/storage/types";

export function useCourseSubjectContentCounts(courseSubjectIds: string[]): ContentCountsResult {
  const results = useQueries({
    queries: courseSubjectIds.map((courseSubjectId) => ({
      queryKey: queryKeys.contentItemsByCourseSubject(courseSubjectId),
      queryFn: () =>
        api.get<ContentItem[]>("/v1/content/items", { course_subject_id: courseSubjectId }),
    })),
  });

  const byCourseSubject: Record<string, number> = {};
  results.forEach((result, index) => {
    const courseSubjectId = courseSubjectIds[index];
    if (!courseSubjectId) return;
    byCourseSubject[courseSubjectId] = (result.data ?? []).length;
  });

  return {
    byCourseSubject,
    isLoading: results.some((result) => result.isLoading),
  };
}
