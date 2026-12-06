import { Check } from "lucide-react";

import { StatusPill } from "@/components/ui-kit";
import { audienceLabel } from "@/features/resources/resource-meta";

export function ReviewStep({
  schoolScope,
  selectedSchools,
  schoolName,
  title,
  type,
  area,
  grades,
  visibleTo,
  origin,
  file,
  canPublish,
}: {
  schoolScope: "all" | "some";
  selectedSchools: string[];
  schoolName: (id: string) => string;
  title: string;
  type: string;
  area: string;
  grades: string[];
  visibleTo: string;
  origin: "upload" | "link";
  file: File | null;
  canPublish: boolean;
}) {
  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-success/40 bg-success-soft px-3 py-2 text-sm text-success">
        <Check className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden />
        <span>
          Al publicar, el material queda disponible para{" "}
          {schoolScope === "all" ? (
            "todos los colegios de la red"
          ) : (
            <>
              {selectedSchools.length} {selectedSchools.length === 1 ? "colegio" : "colegios"}:{" "}
              {selectedSchools.map(schoolName).join(", ")}
            </>
          )}
          .
        </span>
      </p>

      <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
        <dt className="text-muted-foreground">Título</dt>
        <dd>{title}</dd>
        <dt className="text-muted-foreground">Tipo</dt>
        <dd>{type}</dd>
        <dt className="text-muted-foreground">Área</dt>
        <dd>{area}</dd>
        <dt className="text-muted-foreground">Grados</dt>
        <dd>{grades.length > 0 ? grades.join(" · ") : "Todo el colegio"}</dd>
        <dt className="text-muted-foreground">Visible para</dt>
        <dd>{audienceLabel(visibleTo)}</dd>
        <dt className="text-muted-foreground">Colegios</dt>
        <dd>
          {schoolScope === "all"
            ? "Todos los colegios de la red"
            : selectedSchools.map(schoolName).join(" · ")}
        </dd>
        <dt className="text-muted-foreground">Origen</dt>
        <dd>{origin === "upload" ? `Carga manual · ${file?.name ?? ""}` : "Enlace externo"}</dd>
        <dt className="text-muted-foreground">Estado final</dt>
        <dd>
          <StatusPill label="Publicado" tone="success" />
        </dd>
      </dl>

      {!canPublish && (
        <p className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-xs text-warning">
          Falta el título, el tipo o el área. Si el material es para ciertos colegios, elige al
          menos uno.
        </p>
      )}
    </div>
  );
}
