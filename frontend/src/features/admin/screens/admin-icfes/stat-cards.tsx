import { BarChart3, CheckCircle2, Target } from "lucide-react";

import { StatCard } from "@/components/ui-kit";
import { type GradeAverage } from "@/lib/school/icfes";

import type { SimulatorKpis, SimulatorsQuery } from "./types";

type StatCardsProps = {
  simulators: SimulatorsQuery;
  kpis: SimulatorKpis | undefined;
  averages: GradeAverage[];
};

const StatCards = ({ simulators, kpis, averages }: StatCardsProps) => (
  <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
    <StatCard
      label="Simulacros disponibles"
      value={String(kpis?.available ?? 0)}
      delta={
        kpis ? (
          <>
            <b className="font-semibold text-foreground">{kpis.not_activated}</b> sin activar en tu
            colegio
          </>
        ) : undefined
      }
      icon={Target}
      tone="primary"
      loading={simulators.isLoading}
    />
    <StatCard
      label="Activados por tu colegio"
      value={String(kpis?.activated ?? 0)}
      delta={
        kpis ? (
          <>
            <b className="font-semibold text-foreground">{kpis.activated_courses}</b> cursos con
            prueba asignada
          </>
        ) : undefined
      }
      icon={CheckCircle2}
      tone="success"
      loading={simulators.isLoading}
    />
    {averages.map((average) => (
      <StatCard
        key={average.grade}
        label={`Promedio ${average.grade}`}
        value={`${average.latest_average || average.average_score} / ${kpis?.max_score ?? 500}`}
        delta={
          average.delta === null || average.delta === undefined ? (
            "primer corte medido del grado"
          ) : (
            <>
              <b className="font-semibold text-foreground">
                {average.delta > 0 ? `+${average.delta}` : average.delta}
              </b>{" "}
              frente al corte anterior
            </>
          )
        }
        icon={BarChart3}
        tone="teal"
        loading={simulators.isLoading}
      />
    ))}
    {averages.length === 0 && (
      <StatCard
        label="Promedio por grado"
        value="—"
        delta="Todavía no hay simulacros corregidos"
        icon={BarChart3}
        tone="teal"
        loading={simulators.isLoading}
      />
    )}
  </div>
);

export { StatCards };
