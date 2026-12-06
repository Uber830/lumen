// The teacher and the student read the pieces the editorial team published for them and the
// platform enabled for the school; the administrator sees every piece and decides who gets it.
// The audience is the gate and the server applies it: the browser only asks for the page.

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { api, apiBaseUrl } from "@/lib/api/client";

type LibraryCourse = {
  id: string;
  name: string;
};

export type LibraryItem = {
  id: string;
  /** The short code shown under the name: C-1041. */
  ref: string;
  title: string;
  description: string | null;
  /** The area it belongs to: the colour of the cover comes from it. */
  area: string;
  /** What the piece is: "Libro", "Guía", "Evaluación"... */
  type: string;
  kind: string;
  /** Who the piece is for: "all", "teachers" or "students". */
  visible_to: string;
  /** "lumen" when the editorial team loaded it, "colegio" when the school did. */
  origin: string;
  file_size_bytes: number | null;
  /** When the platform enabled it for this school. */
  available_since: string;
  courses: LibraryCourse[];
};

type LibraryAccess = {
  confirmed: boolean;
  enabled_at: string;
  note: string;
};

/** The file of a piece: the viewer shows it inside the platform. */
type LibraryFile = {
  file_name: string;
  mime_type: string;
  size_bytes: number;
  size_label: string;
};

type LibraryDetail = LibraryItem & {
  access: LibraryAccess;
  file: LibraryFile | null;
};

export type LibraryPage = {
  items: LibraryItem[];
  /** How many pieces the filters leave. */
  total: number;
  /** How much the school has, with no filters. */
  available_total: number;
  page: number;
  per_page: number;
  pages: number;
  /** The areas the reader can filter by. */
  areas: string[];
  /** The audiences the reader can filter by. */
  audiences: string[];
};

/** List filters, as the URL sends them. */
type LibraryFilters = {
  q?: string;
  area?: string;
  page?: number;
};

const libraryKeys = {
  list: (filters: LibraryFilters) => ["school", "library", filters] as const,
  detail: (id: string) => ["school", "library", "detail", id] as const,
};

export const LIBRARY_PAGE_SIZE = 12;

/** The library, filtered and paginated in the server: the catalog of the platform is never
 * pulled into the browser to be filtered there. */
export function useLibrary(filters: LibraryFilters): UseQueryResult<LibraryPage, Error> {
  return useQuery({
    queryKey: libraryKeys.list(filters),
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.q) params.set("q", filters.q);
      if (filters.area && filters.area !== "all") params.set("area", filters.area);
      params.set("page", String(filters.page ?? 1));
      params.set("per_page", String(LIBRARY_PAGE_SIZE));
      return api.get<LibraryPage>(`/v1/school/library?${params.toString()}`);
    },
  });
}

export function useLibraryDetail(id: string | null): UseQueryResult<LibraryDetail, Error> {
  return useQuery({
    queryKey: libraryKeys.detail(id ?? ""),
    enabled: Boolean(id),
    queryFn: () => api.get<LibraryDetail>(`/v1/school/library/${id}`),
  });
}

/** Fetched with the session cookie so the browser can show it without a public address:
 * the piece is consulted, not downloaded. */
export async function fetchLibraryFile(id: string): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/v1/school/library/${id}/file`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error("No se pudo cargar el archivo del recurso.");
  }
  return await response.blob();
}
