import { type Dispatch, type SetStateAction } from "react";

import { audienceLabel } from "@/features/resources/resource-meta";
import { useCatalogOptions, usePlatformSchools } from "@/lib/platform/hooks";
import { cn } from "@/lib/utils";

export function MetadataStep({
  options,
  title,
  setTitle,
  type,
  setType,
  area,
  setArea,
  grades,
  toggleGrade,
  visibleTo,
  setVisibleTo,
  schoolScope,
  setSchoolScope,
  schools,
  selectedSchools,
  toggleSchool,
  description,
  setDescription,
}: {
  options: ReturnType<typeof useCatalogOptions>;
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  type: string;
  setType: Dispatch<SetStateAction<string>>;
  area: string;
  setArea: Dispatch<SetStateAction<string>>;
  grades: string[];
  toggleGrade: (grade: string) => void;
  visibleTo: string;
  setVisibleTo: Dispatch<SetStateAction<string>>;
  schoolScope: "all" | "some";
  setSchoolScope: Dispatch<SetStateAction<"all" | "some">>;
  schools: ReturnType<typeof usePlatformSchools>;
  selectedSchools: string[];
  toggleSchool: (schoolId: string) => void;
  description: string;
  setDescription: Dispatch<SetStateAction<string>>;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-sm font-medium">Título *</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Tipo de material *</span>
          <select
            value={type}
            onChange={(event) => setType(event.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-card px-2.5 text-sm"
          >
            <option value="">Elegí un tipo</option>
            {(options.data?.types ?? []).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Área *</span>
          <select
            value={area}
            onChange={(event) => setArea(event.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-card px-2.5 text-sm"
          >
            <option value="">Elegí un área</option>
            {(options.data?.areas ?? []).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium">Grados</span>
        <div className="flex flex-wrap gap-1.5">
          {(options.data?.grades ?? []).map((grade) => (
            <button
              key={grade}
              type="button"
              onClick={() => toggleGrade(grade)}
              aria-pressed={grades.includes(grade)}
              className={cn(
                "rounded-idx px-2.5 py-1 text-xs font-medium transition-colors",
                grades.includes(grade)
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              {grade}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          A qué grados aplica dentro de cada colegio. Sin grados, aplica a todo el colegio.
        </p>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Visible para</span>
        <select
          value={visibleTo}
          onChange={(event) => setVisibleTo(event.target.value)}
          className="h-10 w-full rounded-lg border border-input bg-card px-2.5 text-sm"
        >
          {(options.data?.visible_to ?? ["all"]).map((value) => (
            <option key={value} value={value}>
              {audienceLabel(value)}
            </option>
          ))}
        </select>
      </label>

      {/* The decision comes before the list: the piece goes to the
          whole network or to the schools that are picked. The list
          only shows up when the team chooses the schools. */}
      <div>
        <span className="mb-1.5 block text-sm font-medium">Colegios que pueden verlo *</span>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {(
            [
              {
                value: "all" as const,
                label: "Todos los colegios",
                hint: "La pieza queda disponible para toda la red.",
              },
              {
                value: "some" as const,
                label: "Ciertos colegios",
                hint: "Solo ven la pieza los que se elijan.",
              },
            ] as const
          ).map((choice) => {
            const on = schoolScope === choice.value;
            return (
              <button
                key={choice.value}
                type="button"
                onClick={() => setSchoolScope(choice.value)}
                aria-pressed={on}
                className={cn(
                  "rounded-idx border px-3 py-2 text-left transition-colors",
                  on ? "border-primary bg-primary-soft" : "border-border hover:border-line-2",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-4 shrink-0 place-items-center rounded border text-[10px] text-primary-foreground",
                      on ? "border-primary bg-primary" : "border-line-2",
                    )}
                  >
                    {on ? "✓" : ""}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{choice.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {choice.hint}
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {schoolScope === "some" && (
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {(schools.data?.items ?? []).map((school) => {
              const on = selectedSchools.includes(school.id);
              return (
                <button
                  key={school.id}
                  type="button"
                  onClick={() => toggleSchool(school.id)}
                  aria-pressed={on}
                  className={cn(
                    "flex items-center gap-2.5 rounded-idx border px-3 py-2 text-left transition-colors",
                    on ? "border-primary bg-primary-soft" : "border-border hover:border-line-2",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-4 shrink-0 place-items-center rounded border text-[10px] text-primary-foreground",
                      on ? "border-primary bg-primary" : "border-line-2",
                    )}
                  >
                    {on ? "✓" : ""}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">{school.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {school.short_code} · {school.students} estudiantes
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <p className="mt-1.5 text-xs text-muted-foreground">
          {schoolScope === "all"
            ? "El material queda para todos los colegios de la red. Puedes cambiarlo más adelante."
            : "Solo estos colegios verán el material. Puedes cambiarlo más adelante sin volver a cargar el archivo."}
        </p>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Descripción para la comunidad</span>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          placeholder="Qué encuentra el docente o el estudiante en este material"
          className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />
      </label>
    </div>
  );
}
