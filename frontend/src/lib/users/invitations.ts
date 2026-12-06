// These call the privileged `/v1/users/*` endpoints: the backend creates the user, the profile and
// the school membership in one go. The session travels in the httpOnly cookie, so the client
// attaches nothing: `credentials: "include"` does it.

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";

import { queryKeys } from "@/features/academics/hooks";
import { api } from "@/lib/api/client";
import type {
  ActivationLinkResult,
  InviteUserInput,
  InviteUserResult,
  MembershipUpdateResult,
  UpdateMembershipInput,
} from "@/lib/users/types";

/** Build the activation link an admin shares with an invited user. */
export function activationLink(token: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
  return `${origin}/activar?token=${encodeURIComponent(token)}`;
}

export function useInviteUser(): UseMutationResult<InviteUserResult, Error, InviteUserInput> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => api.post<InviteUserResult>("/v1/users/invitations", input),
    onSuccess: (result) => {
      // Refresh the members table so the new user shows up right away instead of waiting for React
      // Query to refetch on staleness.
      void qc.invalidateQueries({ queryKey: queryKeys.members(result.school_id) });
      // The panel of the school reads its own lists: a new teacher has to appear in them at once.
      void qc.invalidateQueries({ queryKey: ["school", "teachers"] });
    },
  });
}

/** Activate or deactivate a member (teacher/student) of the school. Deactivating soft-revokes the
 * membership; the backend refuses to let an admin deactivate themselves or the last active admin. */
export function useUpdateMembership(): UseMutationResult<
  MembershipUpdateResult,
  Error,
  UpdateMembershipInput
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ membershipId, revoked }) =>
      api.patch<MembershipUpdateResult>(`/v1/users/memberships/${membershipId}`, { revoked }),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: queryKeys.members(result.school_id) });
      void qc.invalidateQueries({ queryKey: ["school", "teachers"] });
      void qc.invalidateQueries({ queryKey: ["school", "students"] });
    },
  });
}

/** Issue a fresh activation link for a member who has not activated yet. The link is rotated:
 * the one issued before stops working. */
export function useCreateActivationLink(): UseMutationResult<ActivationLinkResult, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      api.post<ActivationLinkResult>(`/v1/users/memberships/${membershipId}/activation-link`),
    onSuccess: () => {
      // The member list changes: the account may already be active.
      void qc.invalidateQueries({ queryKey: ["school_members"] });
      void qc.invalidateQueries({ queryKey: ["school", "teachers"] });
      void qc.invalidateQueries({ queryKey: ["school", "students"] });
    },
  });
}

export type InviteUserMutation = ReturnType<typeof useInviteUser>;
export type UpdateMembershipResult = ReturnType<typeof useUpdateMembership>;
