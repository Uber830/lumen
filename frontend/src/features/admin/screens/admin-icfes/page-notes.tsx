import type { SimulatorKpis } from "./types";

type PageNotesProps = {
  canActivate: boolean;
  kpis: SimulatorKpis | undefined;
};

const PageNotes = ({ canActivate, kpis }: PageNotesProps) => (
  <>
    {!canActivate && (
      <p id="icfes-activate-reason" className="sr-only">
        Activar un simulacro lo hace el administrador principal del colegio.
      </p>
    )}

    <p className="mt-6 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
      <span>
        El puntaje promedio se calcula con las respuestas de los estudiantes de los cursos
        activados, sobre una escala de {kpis?.max_score ?? 500} puntos.
      </span>
    </p>
  </>
);

export { PageNotes };
