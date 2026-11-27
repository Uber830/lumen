// =============================================================================
// The library that the roles read.
// -----------------------------------------------------------------------------
// The administrator manages the library of the school: it sees every piece
// and decides who gets it. The teacher and the student read it: they get
// the pieces that the editorial team published for them and that the
// platform enabled for the school.
//
// The audience of the piece is the gate, and it is the server that applies
// it: the browser never filters the catalog, it only asks for the page it
// wants to see.
//
// The pieces are the ones of the platform catalog, so the card of the shelf
// is the same one the administrator uses: a resource looks the same to the
// team that publishes it and to the one that reads it.
// =============================================================================

import {
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";

import { api, apiBaseUrl } from "@/lib/api/client";

/** One course of the school a piece applies to. */
export type LibraryCourse = {
  id: string;
  name: string;
};

/** One piece of the library. */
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

/** The access of the school to a piece, confirmed. */
export type LibraryAccess = {
  confirmed: boolean;
  enabled_at: string;
  note: string;
};

/** The file of a piece: the viewer shows it inside the platform. */
export type LibraryFile = {
  file_name: string;
  mime_type: string;
  size_bytes: number;
  size_label: string;
};

/** One piece, with the file it carries. */
export type LibraryDetail = LibraryItem & {
  access: LibraryAccess;
  file: LibraryFile | null;
};

/** A page of the library. */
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

/** The filters of the list, as the URL sends them. */
export type LibraryFilters = {
  q?: string;
  area?: string;
  page?: number;
};

export const libraryKeys = {
  list: (filters: LibraryFilters) => ["school", "library", filters] as const,
  detail: (id: string) => ["school", "library", "detail", id] as const,
};

/** How many pieces the shelf shows at once. */
export const LIBRARY_PAGE_SIZE = 12;

/**
 * The library, filtered and paginated in the server.
 *
 * The filters run in the database: the catalog of the platform is never
 * pulled into the browser to be filtered there.
 */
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

/** One piece of the library, with its file. */
export function useLibraryDetail(id: string | null): UseQueryResult<LibraryDetail, Error> {
  return useQuery({
    queryKey: libraryKeys.detail(id ?? ""),
    enabled: Boolean(id),
    queryFn: () => api.get<LibraryDetail>(`/v1/school/library/${id}`),
  });
}

/**
 * The content of the file of a piece.
 *
 * The file is served by the API and shown inside the platform: the piece is
 * consulted, not downloaded. The blob is fetched with the session cookie, so
 * the browser can show it without a public address.
 */
export async function fetchLibraryFile(id: string): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/v1/school/library/${id}/file`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error("No se pudo cargar el archivo del recurso.");
  }
  return await response.blob();
}
