import { Info, Target } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import {
  Chip,
  EmptyState,
  PanelTable,
  SectionCard,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import { type SchoolSimulator } from "@/lib/school/icfes";

import { shortDate, statusLabel } from "./format";
import type { SimulatorKpis, SimulatorsQuery } from "./types";

type SimulatorsTableProps = {
  simulators: SimulatorsQuery;
  kpis: SimulatorKpis | undefined;
  canActivate: boolean;
  setSelected: Dispatch<SetStateAction<SchoolSimulator | null>>;
  openActivation: (simulator: SchoolSimulator) => void;
};

const SimulatorsTable = ({
  simulators,
  kpis,
  canActivate,
  setSelected,
  openActivation,
}: SimulatorsTableProps) => (
  <SectionCard
    className="overflow-hidden"
    bodyClassName="p-0"
    title="Simulacros por grado"
    description="Los carga la plataforma; tú los activas por curso"
  >
    {simulators.isError ? (
      <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
        {simulators.error.message}
      </p>
    ) : simulators.isLoading ? (
      <div className="space-y-2 px-[18px] py-4" aria-hidden>
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-11 animate-pulse rounded-lg bg-muted"
            style={{ animationDelay: `${index * 70}ms` }}
          />
        ))}
      </div>
    ) : (simulators.data?.items.length ?? 0) === 0 ? (
      <EmptyState
        icon={Target}
        title="Sin simulacros habilitados"
        description="El equipo de Lumen habilita los simulacros para tu colegio. Cuando haya uno disponible, aparecerá aquí para que lo actives por curso."
      />
    ) : (
      <TableShell>
        <PanelTable className="w-full border-collapse">
          <caption className="sr-only">
            Simulacros habilitados para tu colegio, con los cursos activados y su puntaje
          </caption>
          <thead>
            <tr>
              <th scope="col" className={`${tableHeadClass} min-w-[240px]`}>
                Simulacro
              </th>
              <th scope="col" className={`${tableHeadClass} w-[90px]`}>
                Grado
              </th>
              <th scope="col" className={`${tableHeadClass} w-[110px]`}>
                Preguntas
              </th>
              <th scope="col" className={`${tableHeadClass} w-[130px]`}>
                Fecha
              </th>
              <th scope="col" className={`${tableHeadClass} w-[130px]`}>
                Estado
              </th>
              <th scope="col" className={`${tableHeadClass} w-[190px]`}>
                Activación
              </th>
              <th scope="col" className={`${tableHeadClass} w-[150px]`}>
                Puntaje promedio
              </th>
              <th scope="col" className={`${tableHeadClass} w-[100px]`}>
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(simulators.data?.items ?? []).map((simulator) => (
              <tr key={simulator.id} className="transition-colors hover:bg-muted">
                <td className={tableCellClass}>
                  <div className="font-medium">{simulator.name}</div>
                  <div className="mt-px font-mono text-[12px] text-muted-foreground">
                    {simulator.code}
                  </div>
                </td>
                <td className={tableCellClass}>{simulator.grade}</td>
                <td className={`${tableCellClass} font-mono text-[12.4px]`}>
                  {simulator.question_count}
                </td>
                <td className={`${tableCellClass} font-mono text-[12.4px] text-muted-foreground`}>
                  {shortDate(simulator.scheduled_at)}
                </td>
                <td className={tableCellClass}>
                  <Chip tone={simulator.status === "cerrado" ? "muted" : "info"} dot>
                    {statusLabel(simulator.status)}
                  </Chip>
                </td>
                <td className={tableCellClass}>
                  {simulator.activations.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {simulator.activations.map((activation) => (
                        <Chip key={activation.course_id} tone="muted">
                          {activation.course_name}
                        </Chip>
                      ))}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">Sin activar</span>
                  )}
                </td>
                <td className={tableCellClass}>
                  {simulator.average_score === null ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <b className="font-mono text-[12.5px]">
                      {simulator.average_score} / {kpis?.max_score ?? 500}
                    </b>
                  )}
                </td>
                <td className={tableCellClass}>
                  <div className="flex justify-end gap-1">
                    {simulator.activated ? (
                      <button
                        type="button"
                        onClick={() => setSelected(simulator)}
                        className="rounded-md px-1.5 py-0.5 text-[13px] text-primary transition-colors hover:bg-primary-soft"
                      >
                        Abrir
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!canActivate) return;
                          openActivation(simulator);
                        }}
                        aria-disabled={!canActivate}
                        aria-describedby={canActivate ? undefined : "icfes-activate-reason"}
                        title={
                          canActivate
                            ? "Activar este simulacro por curso"
                            : "Esta acción la hace el administrador principal del colegio."
                        }
                        className="rounded-md px-1.5 py-0.5 text-[13px] text-primary transition-colors hover:bg-primary-soft aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground aria-disabled:hover:bg-transparent"
                      >
                        Activar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </PanelTable>
      </TableShell>
    )}

    <p className="flex items-start gap-2 border-t border-border px-[18px] py-3.5 text-[12.5px] text-muted-foreground">
      <Info className="mt-px size-4 shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
      <span>
        El equipo de Lumen carga y habilita los simulacros; tu colegio decide en qué cursos se
        aplican y hasta qué fecha. Un simulacro sin activar no llega a los estudiantes.
      </span>
    </p>
  </SectionCard>
);

export { SimulatorsTable };
