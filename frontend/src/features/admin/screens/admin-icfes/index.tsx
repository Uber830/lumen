import { Info, Target } from "lucide-react";

import { PageHeader, SectionCard } from "@/components/ui-kit";

import { SimuladoresDeLaEscuela } from "./simulators";

/**
 * The simulators of the school are not shown yet: still being tuned; the flag brings them back.
 */
const SIMULADORES_VISIBLES = false;

export function IcfesColegioPage() {
  if (!SIMULADORES_VISIBLES) return <IcfesProximamente />;
  return <SimuladoresDeLaEscuela />;
}

/** The notice that replaces the list while the module is being tuned. */
function IcfesProximamente() {
  return (
    <>
      <PageHeader
        title="ICFES"
        subtitle="Los simulacros Saber del colegio están en camino: el equipo de Lumen los está preparando."
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <div className="flex flex-col items-center gap-3 px-[18px] py-14 text-center">
          <span className="grid size-12 place-items-center rounded-idx border border-border bg-secondary">
            <Target className="size-6 text-primary" strokeWidth={1.8} aria-hidden />
          </span>
          <p className="text-[15px] font-semibold text-foreground">Próximamente</p>
          <p className="max-w-md text-[13px] text-muted-foreground">
            Simulacros Saber por grado, con la activación por curso y los resultados del colegio. Te
            avisamos en cuanto estén listos.
          </p>
        </div>

        <p className="flex items-start gap-2 border-t border-border px-[18px] py-3.5 text-[12.5px] text-muted-foreground">
          <Info className="mt-px size-4 shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
          <span>
            Mientras tanto, el material y las tareas de tus cursos siguen en{" "}
            <strong>Biblioteca</strong> y en <strong>Cursos y materias</strong>.
          </span>
        </p>
      </SectionCard>
    </>
  );
}
