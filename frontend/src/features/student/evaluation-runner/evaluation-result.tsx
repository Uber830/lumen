import { AlertTriangle, CheckCircle2 } from "lucide-react";

import { StatusBadge } from "@/components/status-badge";
import { PageHeader, SectionCard } from "@/components/ui-kit";
import type { EvaluationAttempt } from "@/lib/api/types";

/** The result of a submitted attempt. */
export function EvaluationResult({
  attempt,
  onExit,
}: {
  attempt: EvaluationAttempt;
  onExit: () => void;
}) {
  const score = attempt.score !== null ? Number(attempt.score) : null;
  const maxScore = attempt.max_score !== null ? Number(attempt.max_score) : null;
  const percent =
    score !== null && maxScore !== null && maxScore > 0 ? (score / maxScore) * 100 : null;

  return (
    <>
      <PageHeader
        title="Evaluación entregada"
        subtitle="Este es el resultado que calculó el backend"
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="surface-card p-5">
          <p className="text-sm font-medium text-muted-foreground">Puntaje</p>
          <p className="mt-3 text-3xl font-bold tracking-tight">
            {score !== null ? score : "—"}
            {maxScore !== null ? (
              <span className="text-lg text-muted-foreground"> / {maxScore}</span>
            ) : null}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-sm font-medium text-muted-foreground">Desempeño</p>
          <p className="mt-3 text-3xl font-bold tracking-tight">
            {percent !== null ? `${percent.toFixed(0)}%` : "—"}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-sm font-medium text-muted-foreground">Estado</p>
          <div className="mt-3">
            {attempt.status === "graded" ? (
              <StatusBadge tone="success">
                <CheckCircle2 className="size-3" /> Calificada
              </StatusBadge>
            ) : (
              <StatusBadge tone="warning">
                <AlertTriangle className="size-3" /> En revisión del docente
              </StatusBadge>
            )}
          </div>
        </div>
      </div>

      <SectionCard title="¿Qué sigue?">
        <p className="text-sm text-muted-foreground">
          Las preguntas abiertas las revisa tu docente. El puntaje final aparece en "Mis notas"
          cuando la calificación esté registrada.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Volver a mis evaluaciones
        </button>
      </SectionCard>
    </>
  );
}
