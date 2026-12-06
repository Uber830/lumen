import { type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { Check, Send } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";

import {
  Chip,
  EmptyState,
  Pagination,
  SearchField,
  SectionCard,
  SkeletonRows,
  StatusPill,
  TableShell,
  Tag,
  Toolbar,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import {
  CASE_CATEGORY_LABEL,
  CASE_CHANNEL_LABEL,
  CASE_LEVEL_LABEL,
  CASE_LEVEL_TONE,
  CASE_STATUS_LABEL,
  CASE_STATUS_TONE,
  type CaseCategory,
  type CaseChannel,
  type CaseDetail,
  type CaseLevel,
  type CaseOptions,
  type CaseStatus,
  type CaseSummary,
  type Page,
  type SchoolSummary,
} from "@/lib/platform/types";

type CasesTabProps = {
  q: string;
  setQ: Dispatch<SetStateAction<string>>;
  status: string;
  setStatus: Dispatch<SetStateAction<string>>;
  level: string;
  setLevel: Dispatch<SetStateAction<string>>;
  schoolId: string;
  setSchoolId: Dispatch<SetStateAction<string>>;
  caseOptions: UseQueryResult<CaseOptions, Error>;
  schools: UseQueryResult<Page<SchoolSummary>, Error>;
  cases: UseQueryResult<Page<CaseSummary>, Error>;
  total: number;
  pageCount: number;
  items: CaseSummary[];
  selected: string[];
  selectedCases: CaseSummary[];
  resolve: UseMutationResult<CaseDetail, Error, string>;
  PER_PAGE: number;
  toggleCase: (id: string) => void;
  resolveSelected: () => Promise<void>;
  setPage: Dispatch<SetStateAction<number>>;
  setSelected: Dispatch<SetStateAction<string[]>>;
  setReplyTo: Dispatch<SetStateAction<CaseSummary[] | null>>;
  setOpenId: Dispatch<SetStateAction<string | null>>;
};

export function CasesTab({
  q,
  setQ,
  status,
  setStatus,
  level,
  setLevel,
  schoolId,
  setSchoolId,
  caseOptions,
  schools,
  cases,
  total,
  pageCount,
  items,
  selected,
  selectedCases,
  resolve,
  PER_PAGE,
  toggleCase,
  resolveSelected,
  setPage,
  setSelected,
  setReplyTo,
  setOpenId,
}: CasesTabProps) {
  return (
    <SectionCard className="overflow-hidden" bodyClassName="p-0">
      <Toolbar>
        <SearchField
          value={q}
          onChange={(value) => {
            setQ(value);
            setPage(1);
          }}
          placeholder="Buscar caso"
          className="h-9 w-full rounded-idx border border-input sm:w-72"
        />

        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          aria-label="Filtrar por estado del caso"
          className="h-9 rounded-idx border border-input bg-card px-2.5 text-sm"
        >
          <option value="">Todos los estados</option>
          {(caseOptions.data?.statuses ?? []).map((value) => (
            <option key={value} value={value}>
              {CASE_STATUS_LABEL[value as CaseStatus] ?? value}
            </option>
          ))}
        </select>

        <select
          value={level}
          onChange={(event) => {
            setLevel(event.target.value);
            setPage(1);
          }}
          aria-label="Filtrar por nivel del caso"
          className="h-9 rounded-idx border border-input bg-card px-2.5 text-sm"
        >
          <option value="">Todos los niveles</option>
          {(caseOptions.data?.levels ?? []).map((value) => (
            <option key={value} value={value}>
              {CASE_LEVEL_LABEL[value as CaseLevel] ?? value}
            </option>
          ))}
        </select>

        <select
          value={schoolId}
          onChange={(event) => {
            setSchoolId(event.target.value);
            setPage(1);
          }}
          aria-label="Filtrar por colegio"
          className="h-9 max-w-64 rounded-idx border border-input bg-card px-2.5 text-sm"
        >
          <option value="">Todos los colegios</option>
          {(schools.data?.items ?? []).map((school) => (
            <option key={school.id} value={school.id}>
              {school.name}
            </option>
          ))}
        </select>

        <div className="ml-auto">
          <Chip tone="muted">{cases.isLoading ? "—" : `${total} caso(s)`}</Chip>
        </div>
      </Toolbar>

      <p className="border-b border-border px-5 py-2.5 text-xs text-muted-foreground">
        Todo caso entra como <b className="text-foreground">Abierto</b>. Al responderlo queda{" "}
        <b className="text-foreground">En espera</b> (ya le respondimos y esperamos al colegio); al
        marcarlo como resuelto queda <b className="text-foreground">Resuelto</b>.
      </p>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-primary-soft px-5 py-2.5">
          <span className="text-xs font-semibold text-primary">
            {selected.length} seleccionado(s)
          </span>
          <button
            type="button"
            onClick={() => setReplyTo(selectedCases)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-muted"
          >
            <Send className="size-3.5" strokeWidth={1.9} aria-hidden />
            Responder
          </button>
          <button
            type="button"
            onClick={() => void resolveSelected()}
            disabled={resolve.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-muted disabled:opacity-60"
          >
            <Check className="size-3.5" strokeWidth={1.9} aria-hidden />
            Marcar como resuelto
          </button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="ml-auto text-xs font-semibold text-primary hover:underline"
          >
            Quitar la selección
          </button>
        </div>
      )}

      {cases.isLoading ? (
        <SkeletonRows rows={6} columns={7} />
      ) : items.length === 0 ? (
        <EmptyState title="Sin casos" description="No hay casos que coincidan con el filtro." />
      ) : (
        <>
          <TableShell>
            <table className="w-full text-[13.4px]">
              <caption className="sr-only">Casos que abriron los colegios.</caption>
              <thead className="table-head-band">
                <tr>
                  <th scope="col" aria-label="Seleccionar" className={`${tableHeadClass} w-10`} />
                  <th scope="col" className={tableHeadClass}>
                    Caso
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Colegio
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Solicita
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Canal
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Nivel
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Estado
                  </th>
                  <th scope="col" className={`${tableHeadClass} text-right`}>
                    Recibido
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-muted">
                    <td className={tableCellClass}>
                      <input
                        type="checkbox"
                        className="size-3.5 accent-primary"
                        checked={selected.includes(item.id)}
                        onChange={() => toggleCase(item.id)}
                        aria-label={`Seleccionar ${item.code}`}
                      />
                    </td>
                    <td className={tableCellClass}>
                      <button
                        type="button"
                        onClick={() => setOpenId(item.id)}
                        className="text-left font-medium text-foreground hover:text-primary"
                      >
                        {item.title}
                      </button>
                      <span className="mt-px block font-mono text-[12px] text-muted-foreground">
                        {item.code} · {item.message_count} mensaje(s)
                      </span>
                    </td>
                    <td className={tableCellClass}>{item.school_name ?? "—"}</td>
                    <td className={tableCellClass}>
                      <span className="block">{item.opened_by_name}</span>
                      <span className="block text-[12px] text-muted-foreground">
                        {CASE_CATEGORY_LABEL[item.category as CaseCategory] ?? item.category}
                      </span>
                    </td>
                    <td className={tableCellClass}>
                      <Tag>{CASE_CHANNEL_LABEL[item.channel as CaseChannel] ?? item.channel}</Tag>
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill
                        label={CASE_LEVEL_LABEL[item.level as CaseLevel] ?? item.level}
                        tone={CASE_LEVEL_TONE[item.level as CaseLevel] ?? "muted"}
                      />
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill
                        label={CASE_STATUS_LABEL[item.status as CaseStatus] ?? item.status}
                        tone={CASE_STATUS_TONE[item.status as CaseStatus] ?? "muted"}
                      />
                    </td>
                    <td
                      className={`${tableCellClass} text-right text-[12.5px] text-muted-foreground`}
                    >
                      {new Date(item.opened_at).toLocaleString("es-CO", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
          <Pagination
            page={cases.data?.page ?? 1}
            pageCount={pageCount}
            total={total}
            pageSize={PER_PAGE}
            onPageChange={setPage}
            always
          />
        </>
      )}
    </SectionCard>
  );
}
