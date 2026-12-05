// The academic cycle of the school: its assignments and its periods.
// An assignment ties a teacher to a course subject and is what enables access to the content; a
// period is the cycle, with one current at a time, and closing it takes the cycle's material
// out of the active material. Only the principal may close or mark one current.

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";

import { api } from "@/lib/api/client";

/** One assignment, with the material the teacher sees through it. */
export type SchoolAssignment = {
  id: string;
  teacher_id: string;
  /** The course subject this assignment points to. */
  course_subject_id: string;
  teacher_name: string | null;
  teacher_email: string | null;
  teacher_avatar_url: string | null;
  course_id: string;
  course_name: string;
  subject_id: string;
  subject_name: string;
  subject_area: string | null;
  /** How many pieces of material the teacher sees through it. */
  visible_materials_count: number;
};

/** The assignments of one teacher: the row is the person. */
type TeacherAssignments = {
  teacher_id: string;
  teacher_name: string | null;
  teacher_email: string | null;
  teacher_avatar_url: string | null;
  assignments: SchoolAssignment[];
  visible_materials_count: number;
};

/** One page of the teachers that have assignments. */
type AssignmentPage = {
  items: TeacherAssignments[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
};

/** One academic period of the school. */
export type SchoolPeriod = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  modality: string;
  delivery_modality: string | null;
  /** vigente, cerrado or future. */
  status: "vigente" | "cerrado" | "future";
  is_current: boolean;
  closed_at: string | null;
};

/** The answer of a close. */
type PeriodClosed = {
  id: string;
  name: string;
  closed_at: string;
  archived_materials: number;
};

export const cycleKeys = {
  assignments: (teacherId?: string, courseId?: string, page = 1) =>
    ["school", "assignments", teacherId ?? "all", courseId ?? "all", page] as const,
  periods: () => ["school", "periods"] as const,
};

/** The assignments of the school, with the material each one sees. The rows are the teachers
 *  and the page is cut in the server: the browser asks for the page it is going to show. */
export function useSchoolAssignments(
  teacherId?: string,
  courseId?: string,
  page = 1,
): UseQueryResult<AssignmentPage, Error> {
  return useQuery({
    queryKey: cycleKeys.assignments(teacherId, courseId, page),
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), per_page: "10" });
      if (teacherId && teacherId !== "all") params.set("teacher_id", teacherId);
      if (courseId && courseId !== "all") params.set("course_id", courseId);
      return api.get<AssignmentPage>(`/v1/school/assignments?${params}`);
    },
    placeholderData: (previous) => previous,
  });
}

/** The periods of the school, the current one first. */
export function useSchoolPeriods(): UseQueryResult<SchoolPeriod[], Error> {
  return useQuery({
    queryKey: cycleKeys.periods(),
    queryFn: () => api.get<SchoolPeriod[]>("/v1/school/periods"),
  });
}

/** Close a period: the material of the cycle leaves the active material. */
export function useClosePeriod(): UseMutationResult<PeriodClosed, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (periodId: string) =>
      api.post<PeriodClosed>(`/v1/school/periods/${periodId}/close`, {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: cycleKeys.periods() });
      // The material of the school changes when a cycle is closed.
      void qc.invalidateQueries({ queryKey: ["school", "material"] });
      void qc.invalidateQueries({ queryKey: ["school", "assignments"] });
    },
  });
}

/** Mark a period as the current one: the previous one is closed. */
export function useSetCurrentPeriod(): UseMutationResult<
  { id: string; name: string; closed_previous: string[] },
  Error,
  string
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (periodId: string) =>
      api.post<{ id: string; name: string; closed_previous: string[] }>(
        `/v1/school/periods/${periodId}/set-current`,
        {},
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: cycleKeys.periods() });
      void qc.invalidateQueries({ queryKey: ["school", "material"] });
      void qc.invalidateQueries({ queryKey: ["school", "assignments"] });
    },
  });
}
