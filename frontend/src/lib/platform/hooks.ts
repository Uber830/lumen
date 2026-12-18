// Every call goes to `/v1/platform`, which only the platform team can use, and the listing asks
// for one page with its filters: the browser never downloads the whole catalog. A school's
// access is saved optimistically and rolled back with the reason when the server refuses it.

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";

import { ApiError, api, apiBaseUrl } from "@/lib/api/client";
import { useEvent } from "@/lib/events/event-stream";
import type {
  AdminPinResponse,
  AuditEntry,
  CaseDetail,
  CaseOptions,
  CaseSummary,
  CatalogOptions,
  CreateMaterialInput,
  DeletedSchool,
  MaterialDetail,
  MaterialStatus,
  Page,
  PlatformMetrics,
  PlatformSession,
  RegisteredSchool,
  SchoolAdminCreated,
  SchoolDetail,
  SchoolSummary,
  SupportAccess,
  SupportSchoolView,
  UploadResult,
} from "@/lib/platform/types";

const platformKeys = {
  metrics: ["platform", "metrics"] as const,
  options: ["platform", "options"] as const,
  catalog: (filters: CatalogFilters) => ["platform", "catalog", filters] as const,
  material: (id: string | null) => ["platform", "material", id ?? "none"] as const,
  schools: (filters: SchoolFilters) => ["platform", "schools", filters] as const,
  school: (id: string | null) => ["platform", "school", id ?? "none"] as const,
  audit: (filters: AuditFilters) => ["platform", "audit", filters] as const,
  cases: (filters: CaseFilters) => ["platform", "cases", filters] as const,
  case: (id: string | null) => ["platform", "case", id ?? "none"] as const,
  caseOptions: ["platform", "case-options"] as const,
  supportAccess: (schoolId: string | null) =>
    ["platform", "support-access", schoolId ?? "all"] as const,
  supportView: (schoolId: string | null) =>
    ["platform", "support-view", schoolId ?? "none"] as const,
};

interface CatalogFilters {
  q?: string;
  type?: string;
  status?: string;
  visible_to?: string;
  school_id?: string;
  page?: number;
  per_page?: number;
}

interface SchoolFilters {
  q?: string;
  status?: string;
  page?: number;
  per_page?: number;
}

interface AuditFilters {
  level?: string;
  school_id?: string;
  event_type?: string;
  page?: number;
  per_page?: number;
}

interface CaseFilters {
  q?: string;
  status?: string;
  level?: string;
  school_id?: string;
  page?: number;
  per_page?: number;
}

/** Figures of the global panel. Only the platform team may ask for them, so the query stays
 * asleep for the other roles. */
export function usePlatformMetrics(enabled = true): UseQueryResult<PlatformMetrics, Error> {
  return useQuery({
    queryKey: platformKeys.metrics,
    queryFn: () => api.get<PlatformMetrics>("/v1/platform/metrics"),
    enabled,
  });
}

/** The closed catalogs: types, areas, grades and statuses. */
export function useCatalogOptions(): UseQueryResult<CatalogOptions, Error> {
  return useQuery({
    queryKey: platformKeys.options,
    queryFn: () => api.get<CatalogOptions>("/v1/platform/catalog-options"),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCatalog(
  filters: CatalogFilters,
): UseQueryResult<Page<import("@/lib/platform/types").MaterialSummary>, Error> {
  return useQuery({
    queryKey: platformKeys.catalog(filters),
    queryFn: () =>
      api.get<Page<import("@/lib/platform/types").MaterialSummary>>("/v1/platform/catalog", {
        q: filters.q || undefined,
        type: filters.type || undefined,
        status: filters.status || undefined,
        visible_to: filters.visible_to || undefined,
        school_id: filters.school_id || undefined,
        page: filters.page ?? 1,
        per_page: filters.per_page ?? 8,
      }),
    placeholderData: (previous) => previous,
  });
}

export function useMaterial(id: string | null): UseQueryResult<MaterialDetail, Error> {
  return useQuery({
    queryKey: platformKeys.material(id),
    queryFn: () => api.get<MaterialDetail>(`/v1/platform/catalog/${id}`),
    enabled: !!id,
  });
}

export function usePlatformSchools(
  filters: SchoolFilters,
): UseQueryResult<Page<SchoolSummary>, Error> {
  return useQuery({
    queryKey: platformKeys.schools(filters),
    queryFn: () =>
      api.get<Page<SchoolSummary>>("/v1/platform/schools", {
        q: filters.q || undefined,
        status: filters.status || undefined,
        page: filters.page ?? 1,
        per_page: filters.per_page ?? 8,
      }),
    placeholderData: (previous) => previous,
  });
}

export function useAudit(filters: AuditFilters): UseQueryResult<Page<AuditEntry>, Error> {
  return useQuery({
    queryKey: platformKeys.audit(filters),
    queryFn: () =>
      api.get<Page<AuditEntry>>("/v1/platform/audit", {
        level: filters.level || undefined,
        school_id: filters.school_id || undefined,
        event_type: filters.event_type || undefined,
        page: filters.page ?? 1,
        per_page: filters.per_page ?? 8,
      }),
    placeholderData: (previous) => previous,
  });
}

/** Create a material; it is born as a draft. */
export function useCreateMaterial(): UseMutationResult<MaterialDetail, Error, CreateMaterialInput> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => api.post<MaterialDetail>("/v1/platform/catalog", input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Edit the metadata. The state and the access have their own calls. */
export function useUpdateMaterial(): UseMutationResult<
  MaterialDetail,
  Error,
  { id: string; input: Partial<CreateMaterialInput> }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }) => api.patch<MaterialDetail>(`/v1/platform/catalog/${id}`, input),
    onSuccess: (material) => {
      qc.setQueryData(platformKeys.material(material.id), material);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

export function useChangeMaterialStatus(): UseMutationResult<
  MaterialDetail,
  Error,
  { id: string; status: MaterialStatus }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) =>
      api.post<MaterialDetail>(`/v1/platform/catalog/${id}/status`, { status }),
    onSuccess: (material) => {
      qc.setQueryData(platformKeys.material(material.id), material);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Replace the schools that can see a material. The server answers 409 when a published
 * material loses a school and the change was not confirmed: the caller asks the user and sends
 * the same request with `confirm: true`. */
export function useSetMaterialSchools(): UseMutationResult<
  MaterialDetail,
  ApiError,
  { id: string; school_ids: string[]; all_schools?: boolean; confirm?: boolean }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, school_ids, all_schools, confirm }) =>
      api.put<MaterialDetail>(`/v1/platform/catalog/${id}/schools`, {
        school_ids,
        ...(all_schools ? { all_schools: true } : {}),
        confirm: confirm ?? false,
      }),
    onSuccess: (material) => {
      qc.setQueryData(platformKeys.material(material.id), material);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Delete a material. Only a draft can be deleted. */
export function useDeleteMaterial(): UseMutationResult<void, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.delete<void>(`/v1/platform/catalog/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Upload a catalog file as multipart: the API checks format and size, computes the digest
 * and answers whether the file is already in the catalog. */
export function useUploadFile(): UseMutationResult<UploadResult, Error, File> {
  return useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`${apiBaseUrl}/v1/platform/uploads`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!response.ok) {
        let detail = `No se pudo subir el archivo (${response.status}).`;
        try {
          const body = (await response.json()) as { detail?: string };
          if (body.detail) detail = body.detail;
        } catch {
          // The body was not JSON: the message above is all we have.
        }
        throw new Error(detail);
      }
      return (await response.json()) as UploadResult;
    },
  });
}

export function useSchool(id: string | null): UseQueryResult<SchoolDetail, Error> {
  return useQuery({
    queryKey: platformKeys.school(id),
    queryFn: () => api.get<SchoolDetail>(`/v1/platform/schools/${id}`),
    enabled: !!id,
  });
}

export function useRegisterSchool(): UseMutationResult<
  RegisteredSchool,
  Error,
  {
    school_name: string;
    short_code: string;
    /** The administrator is optional: a school can be registered before the team knows who
     * will run it. */
    admin_name?: string | null;
    admin_username?: string | null;
    city?: string | null;
  }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => api.post<RegisteredSchool>("/v1/platform/schools", input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Give an administrator to a school and receive the data of access. The membership is what
 * opens the door: until it exists, nobody can sign in to that school. */
export function useCreateSchoolAdmin(): UseMutationResult<
  SchoolAdminCreated,
  Error,
  {
    schoolId: string;
    admin_name: string;
    /** When it is missing, the API builds one from the name. */
    admin_username?: string | null;
  }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, ...body }) =>
      api.post<SchoolAdminCreated>(`/v1/platform/schools/${schoolId}/admin`, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Issue a new PIN for the administrator of a school. The old one stops working at once: the
 * plain PIN travels only in this answer. */
export function useIssueSchoolAdminPin(): UseMutationResult<AdminPinResponse, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (schoolId: string) =>
      api.post<AdminPinResponse>(`/v1/platform/schools/${schoolId}/admin-pin`, {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Give access to a material to more schools. Nobody loses access here: the schools that
 * already had it keep it. */
export function useGrantMaterialSchools(): UseMutationResult<
  MaterialDetail,
  ApiError,
  { id: string; school_ids: string[] }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, school_ids }) =>
      api.post<MaterialDetail>(`/v1/platform/catalog/${id}/schools`, { school_ids }),
    onSuccess: (material) => {
      qc.setQueryData(platformKeys.material(material.id), material);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Enable or disable one material for one school: the switch of the sheet of a school. A
 * published material that loses a school without confirmation answers 409; the caller asks the
 * user and sends the same request with `confirm: true`. */
export function useSetSchoolMaterialAccess(): UseMutationResult<
  SchoolDetail,
  ApiError,
  { schoolId: string; materialId: string; enabled: boolean; confirm?: boolean }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, materialId, enabled, confirm }) =>
      api.put<SchoolDetail>(`/v1/platform/schools/${schoolId}/materials/${materialId}`, {
        enabled,
        confirm: confirm ?? false,
      }),
    onSuccess: (school) => {
      qc.setQueryData(platformKeys.school(school.id), school);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** The closed catalogs of the desk: levels, states and channels. */
export function useCaseOptions(): UseQueryResult<CaseOptions, Error> {
  return useQuery({
    queryKey: platformKeys.caseOptions,
    queryFn: () => api.get<CaseOptions>("/v1/platform/case-options"),
    staleTime: 5 * 60 * 1000,
  });
}

/** Fetched with the session cookie so the browser can show it without a public address:
 * the material is consulted, not downloaded. */
export async function fetchPlatformMaterialFile(fileId: string): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/v1/platform/files/${fileId}`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error("No se pudo cargar el archivo del recurso.");
  }
  return await response.blob();
}

export function useCases(filters: CaseFilters): UseQueryResult<Page<CaseSummary>, Error> {
  const qc = useQueryClient();

  // The bell says that a case arrived or that the school wrote in one: the list is asked again,
  // so the new case shows up without a reload.
  useEvent("notification", () => {
    void qc.invalidateQueries({ queryKey: platformKeys.cases(filters) });
  });

  return useQuery({
    queryKey: platformKeys.cases(filters),
    queryFn: () =>
      api.get<Page<CaseSummary>>("/v1/platform/cases", {
        q: filters.q || undefined,
        status: filters.status || undefined,
        level: filters.level || undefined,
        school_id: filters.school_id || undefined,
        page: filters.page ?? 1,
        per_page: filters.per_page ?? 8,
      }),
    placeholderData: (previous) => previous,
  });
}

export function useCase(id: string | null): UseQueryResult<CaseDetail, Error> {
  return useQuery({
    queryKey: platformKeys.case(id),
    queryFn: () => api.get<CaseDetail>(`/v1/platform/cases/${id}`),
    enabled: !!id,
  });
}

/** Open a conversation with a school. The case belongs to the school: it appears in its own
 * support desk, with the message of the team at the head of the thread. */
export function useCreateCase(): UseMutationResult<
  CaseDetail,
  Error,
  { school_id: string; title: string; category: string; body: string; attachment_ids?: string[] }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post<CaseDetail>("/v1/platform/cases", body),
    onSuccess: (created) => {
      qc.setQueryData(platformKeys.case(created.id), created);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Answer a case. The case goes back to "en_espera". */
export function useAnswerCase(): UseMutationResult<
  CaseDetail,
  Error,
  { id: string; body: string; attachment_ids?: string[] }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body, attachment_ids }) =>
      api.post<CaseDetail>(`/v1/platform/cases/${id}/messages`, { body, attachment_ids }),
    onSuccess: (updated) => {
      qc.setQueryData(platformKeys.case(updated.id), updated);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Upload a file to attach to the answer of a case. The file goes to the store of the school
 * of the case: the school and the support team read the same copy. */
export function useUploadCaseAttachment(): UseMutationResult<
  { id: string; name: string; size: number },
  Error,
  { caseId: string; file: File }
> {
  return useMutation({
    mutationFn: async ({ caseId, file }) => {
      const form = new FormData();
      form.append("file", file, file.name);
      const response = await fetch(`${apiBaseUrl}/v1/platform/cases/${caseId}/attachments`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!response.ok) {
        let detail = `No se pudo adjuntar el archivo (${response.status}).`;
        try {
          const body = await response.json();
          detail = body?.detail ?? detail;
        } catch {
          // The answer was not JSON: the message above is enough.
        }
        throw new Error(detail);
      }
      return (await response.json()) as { id: string; name: string; size: number };
    },
  });
}

export function useResolveCase(): UseMutationResult<CaseDetail, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.post<CaseDetail>(`/v1/platform/cases/${id}/resolve`),
    onSuccess: (updated) => {
      qc.setQueryData(platformKeys.case(updated.id), updated);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** The accesses of the platform team to the schools, the alive ones and the ones that ended. */
export function useSupportAccess(schoolId: string | null): UseQueryResult<SupportAccess[], Error> {
  return useQuery({
    queryKey: platformKeys.supportAccess(schoolId),
    queryFn: async () => {
      // The API answers with the list wrapped in an object: the panel
      // wants the rows, not the envelope.
      const page = await api.get<{ items: SupportAccess[] }>("/v1/platform/support-access", {
        school_id: schoolId ?? undefined,
      });
      return page.items ?? [];
    },
  });
}

/** The read-only view of a school: its figures, its courses and its people. */
export function useSupportSchoolView(
  schoolId: string | null,
): UseQueryResult<SupportSchoolView, Error> {
  return useQuery({
    queryKey: platformKeys.supportView(schoolId),
    queryFn: () => api.get<SupportSchoolView>(`/v1/platform/schools/${schoolId}/support-view`),
    enabled: !!schoolId,
  });
}

/** Give the platform team a read-only access to a school.

 * The access expires on its own after eight hours and the movement goes to the audit trail.
 * Without a user, the access goes to the caller.
 */
export function useGrantSupportAccess(): UseMutationResult<
  SupportAccess,
  Error,
  { school_id: string; reason: string; user_id?: string }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ school_id, reason, user_id }) =>
      api.post<SupportAccess>(`/v1/platform/schools/${school_id}/support-access`, {
        reason,
        ...(user_id ? { user_id } : {}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Take back a support access before it ends. */
export function useRevokeSupportAccess(): UseMutationResult<SupportAccess, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId) =>
      api.delete<SupportAccess>(`/v1/platform/support-access/${membershipId}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Open a help session: the person of the platform team enters the school as its
 * administrator. It is what a school that is starting up asks for: its students,
 * its teachers or its administrators to be created by the team. */
export function useStartAdminSession(): UseMutationResult<
  PlatformSession,
  Error,
  { schoolId: string; reason: string; hours?: number }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, reason, hours }) =>
      api.post<PlatformSession>(`/v1/platform/schools/${schoolId}/admin-session`, {
        reason,
        ...(hours ? { hours } : {}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Close a help session before it ends. */
export function useCloseAdminSession(): UseMutationResult<PlatformSession, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId) =>
      api.delete<PlatformSession>(`/v1/platform/sessions/${membershipId}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Erase a school with everything it holds. The server asks for the confirmation when
 * the school carries data. */
export function useDeleteSchool(): UseMutationResult<
  DeletedSchool,
  ApiError,
  { schoolId: string; confirm?: boolean; reason?: string | null }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, confirm, reason }) =>
      api.delete<DeletedSchool>(`/v1/platform/schools/${schoolId}`, {
        confirm: confirm ?? false,
        reason: reason ?? null,
      }),
    onSuccess: (deleted) => {
      // The school is gone: its own query is removed instead of asked
      // again, and the rest of the console is refreshed.
      const gone = platformKeys.school(deleted.school_id);
      qc.removeQueries({ queryKey: gone });
      void qc.invalidateQueries({
        queryKey: ["platform"],
        predicate: (query) => (query.queryKey as readonly unknown[]).join("/") !== gone.join("/"),
      });
    },
  });
}

export type CatalogOptionsResult = ReturnType<typeof useCatalogOptions>;
export type PlatformSchoolsResult = ReturnType<typeof usePlatformSchools>;
export type CreateMaterialResult = ReturnType<typeof useCreateMaterial>;
