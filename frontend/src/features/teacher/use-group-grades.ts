// The grades of the group of a teacher.
// The dashboard and the list of classes want the same numbers for the current period. That is
// one query per course subject, read all at once with `useQueries`: a hook cannot be called
// in a loop, and React Query keeps the cache of each course subject on its own.

import { useQueries } from "@tanstack/react-query";

import type { CourseSubjectGrade, GroupGradesResult } from "@/features/teacher/types";
import { api } from "@/lib/api/client";
import { gradesKey } from "@/lib/grades/hooks";
import type { Grade } from "@/lib/grades/types";

/** The average of a list of grades, or null when the list is empty. */
function averageOf(scores: number[]): number | null {
  if (scores.length === 0) return null;
  return scores.reduce((total, score) => total + score, 0) / scores.length;
}

/** The average of every course subject of a teacher in a period, and the average of the group. */
export function useGroupGrades(
  courseSubjectIds: string[],
  academicPeriodId: string | null,
): GroupGradesResult {
  const results = useQueries({
    queries: courseSubjectIds.map((courseSubjectId) => ({
      queryKey: gradesKey(courseSubjectId, academicPeriodId),
      enabled: Boolean(academicPeriodId),
      queryFn: () =>
        api.get<Grade[]>("/v1/grades", {
          course_subject_id: courseSubjectId,
          ...(academicPeriodId ? { academic_period_id: academicPeriodId } : {}),
        }),
    })),
  });

  const byCourseSubject: Record<string, CourseSubjectGrade> = {};
  const everyScore: number[] = [];

  results.forEach((result, index) => {
    const courseSubjectId = courseSubjectIds[index];
    if (!courseSubjectId) return;
    const scores = (result.data ?? [])
      .map((grade) => Number(grade.score))
      .filter((score) => Number.isFinite(score));
    byCourseSubject[courseSubjectId] = {
      course_subject_id: courseSubjectId,
      average: averageOf(scores),
      count: scores.length,
    };
    everyScore.push(...scores);
  });

  return {
    byCourseSubject,
    average: averageOf(everyScore),
    count: everyScore.length,
    isLoading: results.some((result) => result.isLoading),
  };
}
