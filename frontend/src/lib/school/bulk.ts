// The bulk creation of the students of a grade: the school reports its students in a
// list and the answer carries the credentials of each one, ready to be printed
// on the cards.

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";

import { api } from "@/lib/api/client";

export type BulkStudentInput = {
  full_name: string;
  /** The text the student signs in with. The backend builds it from the name when it is missing. */
  username?: string | null;
  email?: string | null;
};

export type BulkStudentCreated = {
  user_id: string;
  membership_id: string;
  full_name: string;
  username: string;
  /** The PIN of the new account, in clear. It is shown once. */
  pin: string;
};

export type BulkStudentFailure = {
  index: number;
  full_name: string | null;
  username: string | null;
  error: string;
};

export type BulkStudentsResult = {
  course_id: string;
  created: BulkStudentCreated[];
  failures: BulkStudentFailure[];
};

/** The names of the list, one per line. */
export function parseNames(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 500);
}

export function useBulkCreateStudents(): UseMutationResult<
  BulkStudentsResult,
  Error,
  { course_id: string; students: BulkStudentInput[] }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => api.post<BulkStudentsResult>("/v1/school/students/bulk", input),
    onSuccess: () => {
      // The students of the grade are in the roster now, and the course has
      // one more student.
      void qc.invalidateQueries({ queryKey: ["school", "students"] });
      void qc.invalidateQueries({ queryKey: ["school", "courses"] });
    },
  });
}
