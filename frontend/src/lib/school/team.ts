// Two ranks, and the difference has to be visible: the principal runs the school, the secundario
// helps. The frontend does not decide what a rank may do: the API returns the permissions of the
// caller and of each member, and refuses a second principal.

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";

import { api } from "@/lib/api/client";

type AdminPermission = {
  permission: string;
  label: string;
};

export type SchoolAdmin = {
  membership_id: string;
  user_id: string;
  full_name: string;
  /** The text the administrator signs in with. */
  username: string;
  joined_at: string;
  /** principal or secundario. */
  admin_role: "principal" | "secundario";
  /** activo or inactivo. */
  status: "activo" | "inactivo";
  account_activated: boolean;
  permissions: AdminPermission[];
};

type AdminInvitation = {
  user_id: string;
  username: string;
  membership_id: string;
  admin_role: string;
  /** The PIN of the new administrator, in clear. It is shown once. */
  pin: string;
};

const teamKeys = {
  admins: () => ["school", "admins"] as const,
};

export function useSchoolAdmins(): UseQueryResult<SchoolAdmin[], Error> {
  return useQuery({
    queryKey: teamKeys.admins(),
    queryFn: () => api.get<SchoolAdmin[]>("/v1/school/admins"),
  });
}

/** Invite an administrator to the team. Only the principal can. */
export function useInviteAdmin(): UseMutationResult<
  AdminInvitation,
  Error,
  { username: string; full_name: string; admin_role: string }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => api.post<AdminInvitation>("/v1/school/admins/invite", input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: teamKeys.admins() });
    },
  });
}

export function useUpdateAdminRank(): UseMutationResult<
  SchoolAdmin,
  Error,
  { membership_id: string; admin_role: string }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ membership_id, admin_role }) =>
      api.patch<SchoolAdmin>(`/v1/school/admins/${membership_id}`, { admin_role }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: teamKeys.admins() });
    },
  });
}

/** Hand the principal rank over to another administrator. The school has a single principal: the
 * rank moves from one person to another, and the one who gives it away stays. */
export function useTransferPrincipal(): UseMutationResult<
  SchoolAdmin,
  Error,
  { membership_id: string }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ membership_id }) =>
      api.post<SchoolAdmin>(`/v1/school/admins/${membership_id}/transfer`, {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: teamKeys.admins() });
    },
  });
}

export function useRemoveAdmin(): UseMutationResult<void, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId) => api.delete<void>(`/v1/school/admins/${membershipId}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: teamKeys.admins() });
    },
  });
}

export type UpdateAdminRankResult = ReturnType<typeof useUpdateAdminRank>;
export type TransferPrincipalResult = ReturnType<typeof useTransferPrincipal>;
export type InviteAdminResult = ReturnType<typeof useInviteAdmin>;
export type SchoolAdminsResult = ReturnType<typeof useSchoolAdmins>;
