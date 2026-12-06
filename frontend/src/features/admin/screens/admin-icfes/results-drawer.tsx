import { X } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { type SchoolSimulator } from "@/lib/school/icfes";

import { shortDate } from "./format";
import type { ResultsQuery } from "./types";

type ResultsDrawerProps = {
  selected: SchoolSimulator | null;
  setSelected: Dispatch<SetStateAction<SchoolSimulator | null>>;
  results: ResultsQuery;
};

const ResultsDrawer = ({ selected, setSelected, results }: ResultsDrawerProps) => (
  <>
    {/* The result of the simulator, course by course. */}
    <Drawer open={Boolean(selected)} onOpenChange={(open: boolean) => !open && setSelected(null)}>
      <DrawerContent className="w-full border-l border-border bg-card sm:max-w-[460px]">
        <DrawerHeader className="border-b border-border px-[18px] py-4">
          <DrawerTitle className="text-[15px] font-semibold">
            {results.data?.name ?? selected?.name ?? "Simulacro"}
          </DrawerTitle>
          <DrawerDescription className="font-mono text-[12px] text-muted-foreground">
            {results.data?.code ?? selected?.code}
          </DrawerDescription>
        </DrawerHeader>

        <div className="flex-1 overflow-y-auto px-[18px] py-4">
          {results.isLoading ? (
            <div className="h-24 animate-pulse rounded-xl bg-muted" aria-hidden />
          ) : results.data ? (
            <>
              <dl className="grid grid-cols-[118px_1fr] gap-x-3.5 gap-y-2.5 text-[13.2px]">
                <dt className="text-[12.4px] text-muted-foreground">Grado</dt>
                <dd>{results.data.grade}</dd>
                <dt className="text-[12.4px] text-muted-foreground">Preguntas</dt>
                <dd className="font-mono">{results.data.question_count}</dd>
                <dt className="text-[12.4px] text-muted-foreground">Duración</dt>
                <dd>{results.data.duration_min} min</dd>
                <dt className="text-[12.4px] text-muted-foreground">Fecha</dt>
                <dd className="font-mono">{shortDate(results.data.scheduled_at)}</dd>
                <dt className="text-[12.4px] text-muted-foreground">Puntaje promedio</dt>
                <dd className="font-mono">
                  {results.data.average_score === null
                    ? "—"
                    : `${results.data.average_score} / ${results.data.max_score}`}
                </dd>
              </dl>

              <h3 className="mt-5 text-[13px] font-semibold">Cursos activados</h3>
              {results.data.courses.length === 0 ? (
                <p className="mt-1 text-[13px] text-muted-foreground">
                  Este simulacro todavía no está activado en ningún curso.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {results.data.courses.map((course) => (
                    <li
                      key={course.course_id}
                      className="rounded-xl border border-border bg-secondary p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.2px] font-medium">{course.course_name}</span>
                        <span className="font-mono text-[12.4px] text-muted-foreground">
                          {course.students} respuestas
                        </span>
                      </div>
                      <p className="mt-1 text-[12.4px] text-muted-foreground">
                        Límite {shortDate(course.deadline)} · promedio{" "}
                        <b className="font-mono text-foreground">
                          {course.average_score === null
                            ? "—"
                            : `${course.average_score} / ${results.data.max_score}`}
                        </b>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="text-[13px] text-muted-foreground">
              No se pudo cargar el resultado del simulacro.
            </p>
          )}
        </div>

        <div className="border-t border-border px-[18px] py-4">
          <DrawerClose className="inline-flex w-full items-center justify-center gap-2 rounded-idx border border-input bg-card px-[15px] py-2 text-[13.2px] font-medium text-foreground transition-colors hover:bg-secondary">
            <X className="size-[15.5px]" strokeWidth={1.9} aria-hidden />
            Cerrar
          </DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  </>
);

export { ResultsDrawer };
