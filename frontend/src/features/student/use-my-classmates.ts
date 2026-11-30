// =============================================================================
// The classmates of the student.
// -----------------------------------------------------------------------------
// A student writes to the teachers of their courses, and to the
// classmates they share a course with.
//
// The API returns only those two groups: a student does not get the
// directory of the school, so the picker of a new conversation shows
// the people they actually know.
// =============================================================================

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { api } from "@/lib/api/client";

/** A classmate of the student, with the courses they share. */
export type StudentClassmate = {
  user_id: string;
  full_name: string;
  email: string | null;
  courses: string[];
};

export const myClassmatesKeys = {
  list: (schoolId: string) => ["my_classmates", schoolId] as const,
};

export function useMyClassmates(
  schoolId: string | null,
): UseQueryResult<StudentClassmate[], Error> {
  return useQuery({
    queryKey: schoolId ? myClassmatesKeys.list(schoolId) : ["my_classmates", "none"],
    enabled: Boolean(schoolId),
    queryFn: () => api.get<StudentClassmate[]>("/v1/academics/my-classmates"),
  });
}
