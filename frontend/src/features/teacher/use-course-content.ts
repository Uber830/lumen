// =============================================================================
// The material of the course subjects of a teacher.
// -----------------------------------------------------------------------------
// The list of classes shows how much material each of the teacher's
// course subjects has. The content items are asked one course subject
// at a time, so the hook reads them all at once with `useQueries`: a
// hook cannot be called in a loop.
//
// The key of each query is the one of `useContentItems`, so the subject
// panel and this list share the same cache.
// =============================================================================

import { useQueries } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { queryKeys } from "@/lib/storage/hooks";
import type { ContentItem } from "@/lib/storage/types";
import type { ContentCountsResult } from "@/features/teacher/types";

/** How many content items each course subject has. */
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
