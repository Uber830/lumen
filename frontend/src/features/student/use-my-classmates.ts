// The API returns only the teachers of their courses and the classmates they share a
// course with, so the picker shows the people they actually know.

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { api } from "@/lib/api/client";

type StudentClassmate = {
  user_id: string;
  full_name: string;
  email: string | null;
  courses: string[];
};

const myClassmatesKeys = {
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
