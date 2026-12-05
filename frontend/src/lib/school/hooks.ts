// The school profile hook: read the school's branding.
// Backs the brand of the app-shell: the name and the shield of the school in the rail. The
// school is always the caller's own (the backend resolves it from the session) and the id is
// only a React Query cache key. Writes go through `lib/school/identity`.

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import type { School } from "@/lib/school/types";

const schoolKeys = {
  me: (schoolId: string | null) => ["school", schoolId ?? "none"] as const,
};

/** The caller's school, including its branding. */
export function useSchool(schoolId: string | null): UseQueryResult<School, Error> {
  return useQuery({
    queryKey: schoolKeys.me(schoolId),
    enabled: !!schoolId,
    queryFn: () => api.get<School>("/v1/schools/me"),
  });
}
