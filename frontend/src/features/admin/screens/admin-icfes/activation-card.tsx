import { Target, X } from "lucide-react";
import type { Dispatch, FormEvent, SetStateAction } from "react";

import { Button, SectionCard } from "@/components/ui-kit";
import { type SchoolSimulator } from "@/lib/school/icfes";

import type { ActivateMutation, CoursesQuery } from "./types";

type ActivationCardProps = {
  toActivate: SchoolSimulator | null;
  setToActivate: Dispatch<SetStateAction<SchoolSimulator | null>>;
  onActivate: (event: FormEvent<HTMLFormElement>) => void;
  courses: CoursesQuery;
  courseIds: string[];
  setCourseIds: Dispatch<SetStateAction<string[]>>;
  deadline: string;
  setDeadline: Dispatch<SetStateAction<string>>;
  formError: string | null;
  activate: ActivateMutation;
};

const ActivationCard = ({
  toActivate,
  setToActivate,
  onActivate,
  courses,
  courseIds,
  setCourseIds,
  deadline,
  setDeadline,
  formError,
  activate,
}: ActivationCardProps) => (
  <>
    {/* The activation: the courses where the simulator runs and the
          deadline of the proof. */}
    {toActivate && (
      <SectionCard
        className="mt-4"
        title={`Activar ${toActivate.name}`}
        description={`Elige los cursos donde corre la prueba y la fecha límite (${toActivate.code}).`}
      >
        <form className="space-y-3" onSubmit={onActivate}>
          <fieldset>
            <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Cursos
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {(courses.data ?? []).map((course) => {
                const checked = courseIds.includes(course.id);
                return (
                  <label
                    key={course.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-idx border px-3 py-2 text-[13px] transition-colors ${
                      checked
                        ? "border-primary/50 bg-primary-soft text-foreground"
                        : "border-border bg-background text-muted-foreground hover:border-input"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCourseIds((current) =>
                          current.includes(course.id)
                            ? current.filter((id) => id !== course.id)
                            : [...current, course.id],
                        )
                      }
                      className="size-[15px] accent-primary"
                    />
                    {course.name}
                  </label>
                );
              })}
              {(courses.data ?? []).length === 0 && (
                <p className="text-[13px] text-muted-foreground">
                  El colegio todavía no tiene cursos. Crea uno en «Cursos y materias».
                </p>
              )}
            </div>
          </fieldset>

          <label className="block max-w-[260px]">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Fecha límite
            </span>
            <input
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              required
              className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
          </label>

          {formError && (
            <p role="alert" className="text-[13px] text-destructive">
              {formError}
            </p>
          )}
          {activate.error && (
            <p role="alert" className="text-[13px] text-destructive">
              {activate.error.message}
            </p>
          )}

          <div className="flex items-center gap-2">
            <Button type="submit" icon={Target} disabled={activate.isPending}>
              {activate.isPending ? "Activando..." : "Activar simulacro"}
            </Button>
            <Button variant="ghost" icon={X} onClick={() => setToActivate(null)} type="button">
              Cancelar
            </Button>
          </div>
        </form>
      </SectionCard>
    )}
  </>
);

export { ActivationCard };
