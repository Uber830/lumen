// The teachers of a student.
// A student writes to the teachers of their own courses: the API returns only
// those, with the subjects they teach that student, and never the staff
// directory of the school.

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import type { StudentTeacher } from "@/lib/api/types";

const myTeachersKeys = {
  list: (schoolId: string) => ["my_teachers", schoolId] as const,
};

export function useMyTeachers(schoolId: string | null): UseQueryResult<StudentTeacher[], Error> {
  return useQuery({
    queryKey: schoolId ? myTeachersKeys.list(schoolId) : ["my_teachers", "none"],
    enabled: !!schoolId,
    queryFn: () => api.get<StudentTeacher[]>("/v1/academics/my-teachers"),
  });
}
