import { type UseQueryResult } from "@tanstack/react-query";
import { type Dispatch, type SetStateAction } from "react";

import {
  Chip,
  EmptyState,
  Pagination,
  SectionCard,
  SkeletonRows,
  StatusPill,
  TableShell,
  Toolbar,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import {
  auditEventLabel,
  type AuditEntry,
  type Page,
  type SchoolSummary,
} from "@/lib/platform/types";

type AuditTabProps = {
  audit: UseQueryResult<Page<AuditEntry>, Error>;
  schools: UseQueryResult<Page<SchoolSummary>, Error>;
  auditSchool: string;
  setAuditSchool: Dispatch<SetStateAction<string>>;
  setAuditPage: Dispatch<SetStateAction<number>>;
  auditLevel: string;
  setAuditLevel: Dispatch<SetStateAction<string>>;
  setAuditEvent: Dispatch<SetStateAction<AuditEntry | null>>;
  LEVEL_TONE: Record<AuditEntry["level"], "info" | "warning" | "danger">;
  LEVEL_LABEL: Record<AuditEntry["level"], string>;
  PER_PAGE: number;
};

export function AuditTab({
  audit,
  schools,
  auditSchool,
  setAuditSchool,
  setAuditPage,
  auditLevel,
  setAuditLevel,
  setAuditEvent,
  LEVEL_TONE,
  LEVEL_LABEL,
  PER_PAGE,
}: AuditTabProps) {
  return (
    <SectionCard className="overflow-hidden" bodyClassName="p-0">
      <Toolbar>
        <select
          value={auditSchool}
          onChange={(event) => {
            setAuditSchool(event.target.value);
            setAuditPage(1);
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

        <select
          value={auditLevel}
          onChange={(event) => {
            setAuditLevel(event.target.value);
            setAuditPage(1);
          }}
          aria-label="Filtrar por nivel"
          className="h-9 rounded-idx border border-input bg-card px-2.5 text-sm"
        >
          <option value="">Todos los niveles</option>
          <option value="info">Info</option>
          <option value="warning">Aviso</option>
          <option value="error">Error</option>
        </select>

        <div className="ml-auto">
          <Chip tone="muted">{audit.isLoading ? "—" : `${audit.data?.total ?? 0} evento(s)`}</Chip>
        </div>
      </Toolbar>

      <p className="border-b border-border px-5 py-2.5 text-xs text-muted-foreground">
        Haz clic en un evento para ver su detalle. Los que vienen de un caso de soporte muestran
        también la conversación del ticket.
      </p>

      {audit.isLoading ? (
        <SkeletonRows rows={6} columns={4} />
      ) : (audit.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          title="Sin eventos"
          description="No hay movimientos de la red que coincidan con el filtro."
        />
      ) : (
        <>
          <TableShell>
            <table className="w-full text-[13.4px]">
              <caption className="sr-only">Eventos de la auditoría de la plataforma.</caption>
              <thead className="table-head-band">
                <tr>
                  <th scope="col" className={tableHeadClass}>
                    Evento
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Actor
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Nivel
                  </th>
                  <th scope="col" className={`${tableHeadClass} text-right`}>
                    Fecha
                  </th>
                </tr>
              </thead>
              <tbody>
                {audit.data?.items.map((entry) => (
                  <tr
                    key={entry.id}
                    className="cursor-pointer transition-colors hover:bg-muted"
                    onClick={() => setAuditEvent(entry)}
                  >
                    <td className={tableCellClass}>
                      <button
                        type="button"
                        onClick={() => setAuditEvent(entry)}
                        className="text-left font-medium text-foreground hover:text-primary"
                      >
                        {auditEventLabel(entry.event_type)}
                      </button>
                      <span className="mt-px block font-mono text-[12px] text-muted-foreground">
                        {Object.entries(entry.detail)
                          .map(([key, value]) => `${key}: ${String(value)}`)
                          .join(" · ")}
                      </span>
                    </td>
                    <td className={tableCellClass}>{entry.actor_name ?? "Sistema"}</td>
                    <td className={tableCellClass}>
                      <StatusPill
                        label={LEVEL_LABEL[entry.level] ?? entry.level}
                        tone={LEVEL_TONE[entry.level] ?? "muted"}
                      />
                    </td>
                    <td
                      className={`${tableCellClass} text-right text-[12.5px] text-muted-foreground`}
                    >
                      {new Date(entry.created_at).toLocaleString("es-CO", {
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
            page={audit.data?.page ?? 1}
            pageCount={Math.max(1, Math.ceil((audit.data?.total ?? 0) / PER_PAGE))}
            total={audit.data?.total ?? 0}
            pageSize={PER_PAGE}
            onPageChange={setAuditPage}
            always
          />
        </>
      )}
    </SectionCard>
  );
}
