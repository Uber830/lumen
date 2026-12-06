import { Info, Inbox, Search, Send } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";

import { MemberAvatar } from "@/components/member-avatar";
import {
  Button,
  PanelTable,
  Chip,
  EmptyState,
  Pagination,
  SectionCard,
  TableShell,
  Toolbar,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import { type SupportCaseSummary } from "@/lib/school/support";
import type { SchoolSupportCasesResult } from "@/lib/school/support";

type RequestsCardProps = {
  cases: SchoolSupportCasesResult;
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  setPage: Dispatch<SetStateAction<number>>;
  filtered: SupportCaseSummary[];
  setSelected: Dispatch<SetStateAction<SupportCaseSummary | null>>;
  canWrite: boolean;
  setFormOpen: Dispatch<SetStateAction<boolean>>;
  PER_PAGE: number;
  CATEGORY_LABELS: Record<string, string>;
  statusLabel: (status: string) => string;
  statusTone: (status: string) => "info" | "warn" | "ok";
  shortDate: (value: string) => string;
};

export function RequestsCard({
  cases,
  query,
  setQuery,
  setPage,
  filtered,
  setSelected,
  canWrite,
  setFormOpen,
  PER_PAGE,
  CATEGORY_LABELS,
  statusLabel,
  statusTone,
  shortDate,
}: RequestsCardProps) {
  return (
    <SectionCard className="overflow-hidden" bodyClassName="p-0">
      <Toolbar>
        <div className="relative w-full max-w-[280px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-[15px] -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.9}
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              // A new search starts again in the first page.
              setPage(1);
            }}
            placeholder="Buscar en tus solicitudes"
            aria-label="Buscar en tus solicitudes"
            className="w-full rounded-idx border border-input bg-card py-2 pl-9 pr-3 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
          />
        </div>

        <div className="ml-auto">
          <Chip tone="muted">
            {cases.data
              ? query.trim()
                ? `${cases.data.total} resultados`
                : `${cases.data.total} solicitudes`
              : "—"}
          </Chip>
        </div>
      </Toolbar>

      {cases.isError ? (
        <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
          {cases.error.message}
        </p>
      ) : cases.isLoading ? (
        <div className="space-y-2 px-[18px] py-4" aria-hidden>
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-11 animate-pulse rounded-lg bg-muted"
              style={{ animationDelay: `${index * 70}ms` }}
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={query.trim() ? "Sin resultados" : "Sin solicitudes"}
          description={
            query.trim()
              ? "Ninguna solicitud coincide con la búsqueda."
              : "Envía una solicitud al equipo de Lumen y sigue aquí la respuesta."
          }
          action={
            <Button icon={Send} onClick={() => setFormOpen(true)} disabled={!canWrite}>
              Enviar solicitud
            </Button>
          }
        />
      ) : (
        <TableShell>
          <PanelTable className="w-full border-collapse">
            <caption className="sr-only">Solicitudes del colegio al equipo de Lumen</caption>
            <thead>
              <tr>
                <th scope="col" className={tableHeadClass}>
                  Solicitud
                </th>
                <th scope="col" className={`${tableHeadClass} w-[170px]`}>
                  Categoría
                </th>
                <th scope="col" className={`${tableHeadClass} w-[130px]`}>
                  Estado
                </th>
                <th scope="col" className={`${tableHeadClass} w-[130px]`}>
                  Abierta
                </th>
                <th scope="col" className={`${tableHeadClass} w-[100px]`}>
                  Mensajes
                </th>
                <th scope="col" className={`${tableHeadClass} w-[90px]`}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-muted">
                  <td className={tableCellClass}>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <MemberAvatar name={item.opened_by_name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{item.title}</p>
                        <p className="mt-px truncate font-mono text-[12px] text-muted-foreground">
                          {item.code}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    <Chip tone="muted">{CATEGORY_LABELS[item.category] ?? item.category}</Chip>
                  </td>
                  <td className={tableCellClass}>
                    <Chip tone={statusTone(item.status)} dot>
                      {statusLabel(item.status)}
                    </Chip>
                  </td>
                  <td className={`${tableCellClass} font-mono text-[12.4px] text-muted-foreground`}>
                    {shortDate(item.opened_at)}
                  </td>
                  <td className={`${tableCellClass} font-mono text-[12.5px] font-semibold`}>
                    {item.messages}
                  </td>
                  <td className={tableCellClass}>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="rounded-md px-1.5 py-0.5 text-[13px] text-primary transition-colors hover:bg-primary-soft"
                      >
                        Abrir
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </PanelTable>
        </TableShell>
      )}

      <Pagination
        page={cases.data?.page ?? 1}
        pageCount={cases.data?.pages ?? 0}
        total={cases.data?.total ?? 0}
        pageSize={PER_PAGE}
        onPageChange={setPage}
        always
      />

      <p className="flex items-start gap-2 border-t border-border px-[18px] py-3.5 text-[12.5px] text-muted-foreground">
        <Info className="mt-px size-4 shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
        <span>
          <b className="font-semibold text-foreground">¿Quién responde?</b> El equipo de Lumen, de
          operación de plataforma, responde en este mismo hilo. Cuéntale qué pasó, con qué curso y
          qué material; con eso responden el mismo día.
        </span>
      </p>
    </SectionCard>
  );
}
