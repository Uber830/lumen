// =============================================================================
// The shelf of the library, for the roles that read it.
// -----------------------------------------------------------------------------
// The teacher and the student read the library: they do not publish, they do
// not decide who sees what and they do not choose the school. The shelf is
// the same one the administrator uses — the same card, the same cover, the
// same eye — because a resource has to look the same to the team that
// publishes it and to the one that reads it.
//
// The audience of the piece is the gate and it lives in the server: the
// browser asks for a page and shows what comes back.
// =============================================================================

import { Eye, Search } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Chip,
  EmptyState,
  Pagination,
  SearchField,
  SectionCard,
  Toolbar,
} from "@/components/ui-kit";
import { audienceLabel, coverOf, ResourceCard } from "@/features/resources/resource-card";
import { LibraryPreview } from "@/features/resources/library-preview";
import {
  LIBRARY_PAGE_SIZE,
  useLibrary,
  type LibraryItem,
} from "@/lib/library/library";

/** The size of a piece, in the units a person reads. */
export function formatLibrarySize(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value = value / 1024;
    unit += 1;
  }
  const rounded = value >= 10 ? value.toFixed(0) : value.toFixed(1);
  return `${rounded.replace(".", ",")} ${units[unit]}`;
}

/** The line under the name of a piece: area, courses and size. */
export function libraryMetaOf(item: LibraryItem): string {
  const courses =
    item.courses.length > 0
      ? item.courses.map((course) => course.name).join(" · ")
      : "Todo el colegio";
  return `${item.area} · ${courses} · ${formatLibrarySize(item.file_size_bytes)}`;
}

export function LibraryGrid({
  actionLabel = "Ver",
}: {
  /** The name of the action that opens the piece. */
  actionLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("all");
  const [page, setPage] = useState(1);
  // The eye of the library: the piece is shown as it is.
  const [previewId, setPreviewId] = useState<string | null>(null);

  const library = useLibrary({ q: query, area, page });

  // A new filter starts again on the first page: the second page of the
  // previous filter is not the second page of this one.
  const applyQuery = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const applyArea = (value: string) => {
    setArea(value);
    setPage(1);
  };

  const areas = library.data?.areas ?? [];

  return (
    <>
      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <SearchField
            value={query}
            onChange={applyQuery}
            placeholder="Buscar en la biblioteca"
            label="Buscar en la biblioteca"
            className="w-full max-w-[280px]"
          />

          <select
            value={area}
            onChange={(event) => applyArea(event.target.value)}
            aria-label="Filtrar por área"
            className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
          >
            <option value="all">Todas las áreas</option>
            {areas.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <div className="ml-auto">
            <Chip tone="muted">
              {library.data ? `${library.data.total} recursos` : "—"}
            </Chip>
          </div>
        </Toolbar>

        {library.isError ? (
          <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
            {library.error.message}
          </p>
        ) : library.isLoading ? (
          <div
            className="grid gap-4 px-[18px] py-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            aria-hidden
          >
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-idx border border-border"
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <div className="h-[104px] animate-pulse bg-muted" />
                <div className="space-y-2 p-3">
                  <div
                    className="h-[13px] w-full animate-pulse rounded bg-muted"
                    style={{ animationDelay: `${index * 70}ms` }}
                  />
                  <div className="h-[11px] w-2/3 animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : library.data && library.data.items.length > 0 ? (
          <>
            {/* The shelf: every piece as a card, with its cover. */}
            <ul className="grid gap-4 px-[18px] py-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {library.data.items.map((item) => (
                <li key={item.id}>
                  <ResourceCard
                    data={{
                      title: item.title,
                      type: item.type,
                      area: item.area,
                      meta: libraryMetaOf(item),
                      audience: audienceLabel(item.visible_to),
                      fromSchool: item.origin === "colegio",
                    }}
                    chips={
                      <>
                        <Chip tone={item.visible_to === "all" ? "muted" : "info"}>
                          {audienceLabel(item.visible_to)}
                        </Chip>
                        {item.origin === "colegio" ? (
                          <Chip tone="teal">Cargado por el colegio</Chip>
                        ) : null}
                      </>
                    }
                    actions={
                      /* The control is only the icon: the card does not
                         lose the space with the names. */
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          icon={Eye}
                          className="size-[26px] justify-center px-0"
                          onClick={() => setPreviewId(item.id)}
                          aria-label={`${actionLabel} ${item.title}`}
                          title={actionLabel}
                        />
                      </div>
                    }
                  />
                </li>
              ))}
            </ul>

            <Pagination
              page={library.data.page}
              pageCount={library.data.pages}
              total={library.data.total}
              pageSize={library.data.per_page || LIBRARY_PAGE_SIZE}
              onPageChange={setPage}
              always
            />
          </>
        ) : (
          <EmptyState
            icon={Search}
            title="Sin resultados"
            description="Ajusta los filtros o revisa con el equipo de plataforma los recursos que te faltan."
          />
        )}
      </SectionCard>

      {/* The piece, as it is: the eye. It opens over the shelf. */}
      <LibraryPreview
        key={previewId ?? "vista-previa-cerrada"}
        materialId={previewId}
        onClose={() => setPreviewId(null)}
      />
    </>
  );
}
