import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BarChart3, GraduationCap, Target, TrendingUp } from "lucide-react";

import {
  Chip,
  EmptyHint,
  MeterRow,
  PageHeader,
  PanelTable,
  SectionCard,
  StatCard,
  TableShell,
  Toolbar,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import { useAcademicPeriods } from "@/features/academics/hooks";
import {
  averageOfPeriod,
  currentPeriodName,
  gradedWorks,
  worksOfPeriod,
  yearAverage,
} from "@/features/student/student-data";
import { useMySubmissions } from "@/features/student/use-my-submissions";
import { useMySubjects } from "@/features/student/use-my-subjects";
import { useMyTeachers } from "@/features/student/use-my-teachers";
import { useStudentEvaluations } from "@/features/student/use-evaluations";
import { useStudentGrades } from "@/lib/grades/student";
import { useTasks } from "@/lib/storage/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/estudiante/calificaciones")({
  head: () => ({
    meta: [
      { title: "Calificaciones — Lumen" },
      {
        name: "description",
        content: "Tus notas por materia: de un periodo o de todo el año.",
      },
      { property: "og:title", content: "Calificaciones — Lumen" },
      {
        property: "og:description",
        content: "Promedios por materia y el trabajo que te calificaron.",
      },
    ],
  }),
  component: Calificaciones,
});

/** The scale of the grades. */
const MAX_SCORE = 5;

type ViewMode = "periodo" | "todos";

function formatDate(value: string | null): string {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : date.toLocaleDateString("es-CO");
}

export function Calificaciones() {
  const { session } = useRouteContext({ from: "/estudiante/calificaciones" });
  const schoolId = session.primarySchoolId;
  const studentId = session.user.id;

  const [mode, setMode] = useState<ViewMode>("periodo");
  const [periodName, setPeriodName] = useState<string>("");

  const grades = useStudentGrades(schoolId, studentId);
  const periods = useAcademicPeriods(schoolId);
  const tasks = useTasks(schoolId);
  const submissions = useMySubmissions(schoolId);
  const evaluations = useStudentEvaluations(schoolId, studentId);
  const subjects = useMySubjects(schoolId, studentId);
  const teachers = useMyTeachers(schoolId);

  const periodList = grades.data?.periods ?? [];
  const currentPeriod = useMemo(
    () => currentPeriodName(periods.data ?? []) ?? periodList.at(-1)?.name ?? null,
    [periods.data, periodList],
  );

  // The period that is on screen: the current one until the student
  // picks another one.
  const selectedPeriod = periodName || currentPeriod || periodList[0]?.name || "";

  const rows = grades.data?.rows ?? [];

  const periodAverage = useMemo(
    () => (selectedPeriod ? averageOfPeriod(rows, selectedPeriod) : null),
    [rows, selectedPeriod],
  );

  const works = useMemo(
    () =>
      gradedWorks({
        tasks: tasks.data ?? [],
        submissions: submissions.data ?? [],
        evaluations: evaluations.data ?? [],
        subjects: subjects.items,
        teachers: teachers.data ?? [],
      }),
    [tasks.data, submissions.data, evaluations.data, subjects.items, teachers.data],
  );

  const worksOfSelected = useMemo(
    () => worksOfPeriod(works, periods.data ?? [], selectedPeriod),
    [works, periods.data, selectedPeriod],
  );

  const year = useMemo(() => yearAverage(rows), [rows]);

  const best = useMemo(() => {
    const values = rows
      .map((row) => ({ name: row.subject_name, value: row.average }))
      .filter((row): row is { name: string; value: number } => row.value !== null);
    if (values.length === 0) return null;
    return values.reduce((top, row) => (row.value > top.value ? row : top));
  }, [rows]);

  const lowest = useMemo(() => {
    const values = rows
      .map((row) => ({ name: row.subject_name, value: row.average }))
      .filter((row): row is { name: string; value: number } => row.value !== null);
    if (values.length === 0) return null;
    return values.reduce((low, row) => (row.value < low.value ? row : low));
  }, [rows]);

  if (!schoolId || !studentId) {
    return (
      <div className="surface-card mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">No hay colegio activo</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu cuenta no está asociada a un colegio.
        </p>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Calificaciones"
        subtitle="Tus notas por materia: de un periodo o de todo el año."
      />
      <SectionCard className="mb-4 overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <div
            role="group"
            aria-label="Forma de ver las calificaciones"
            className="flex items-center gap-1 rounded-idx border border-border bg-muted p-[3px]"
          >
            <button
              type="button"
              onClick={() => setMode("periodo")}
              aria-pressed={mode === "periodo"}
              className={cn(
                "rounded-idx px-3 py-1.5 text-[12.6px] font-medium transition-colors",
                mode === "periodo"
                  ? "bg-card text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Por periodo
            </button>
            <button
              type="button"
              onClick={() => setMode("todos")}
              aria-pressed={mode === "todos"}
              className={cn(
                "rounded-idx px-3 py-1.5 text-[12.6px] font-medium transition-colors",
                mode === "todos"
                  ? "bg-card text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Todos los periodos
            </button>
          </div>

          {mode === "periodo" ? (
            <select
              value={selectedPeriod}
              onChange={(event) => setPeriodName(event.target.value)}
              aria-label="Elegir el periodo"
              className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
            >
              {periodList.length === 0 ? <option value="">Sin periodos</option> : null}
              {periodList.map((period) => (
                <option key={period.id} value={period.name}>
                  {period.name}
                </option>
              ))}
            </select>
          ) : null}

          <div className="ml-auto">
            <Chip tone={mode === "todos" ? "info" : "muted"}>
              {mode === "todos" ? "Año completo" : selectedPeriod || "Sin periodo"}
            </Chip>
          </div>
        </Toolbar>
      </SectionCard>

      {grades.isError ? (
        <p role="alert" className="text-[13px] text-destructive">
          {grades.error.message}
        </p>
      ) : grades.isLoading ? (
        <SectionCard>
          <p className="text-[13px] text-muted-foreground">Cargando tus calificaciones...</p>
        </SectionCard>
      ) : mode === "periodo" ? (
        <div className="grid grid-cols-1 gap-4">
          <SectionCard
            title="Promedios por materia"
            description={selectedPeriod ? `El promedio de ${selectedPeriod}` : undefined}
          >
            {rows.length === 0 ? (
              <EmptyHint>Todavía no hay notas registradas para vos.</EmptyHint>
            ) : (
              <>
                <div className="space-y-1">
                  {rows.map((row) => {
                    const value = row.grades[selectedPeriod];
                    return (
                      <MeterRow
                        key={row.course_subject_id}
                        label={row.subject_name}
                        value={value ?? 0}
                        max={MAX_SCORE}
                        display={value === null || value === undefined ? "—" : value.toFixed(2)}
                      />
                    );
                  })}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                  <div>
                    <p className="text-[15px] font-semibold">Promedio del periodo</p>
                    <p className="mt-px text-[12.5px] text-muted-foreground">
                      {rows.length} materia{rows.length === 1 ? "" : "s"} · {selectedPeriod}
                    </p>
                  </div>
                  <span className="font-mono text-[24px] font-bold tracking-[-0.03em]">
                    {periodAverage !== null ? periodAverage.toFixed(2) : "—"}
                  </span>
                </div>
              </>
            )}
          </SectionCard>

          <SectionCard
            title="Qué te calificaron en este periodo"
            description="Tareas y evaluaciones que tus docentes ya revisaron"
            bodyClassName="p-0"
          >
            {worksOfSelected.length === 0 ? (
              <div className="px-[18px] py-5">
                <EmptyHint>
                  En {selectedPeriod || "este periodo"} todavía no hay trabajos calificados.
                </EmptyHint>
              </div>
            ) : (
              <TableShell>
                <PanelTable className="w-full border-collapse">
                  <caption className="sr-only">
                    Los trabajos que te calificaron en {selectedPeriod || "este periodo"}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className={tableHeadClass}>
                        Trabajo
                      </th>
                      <th scope="col" className={tableHeadClass}>
                        Materia
                      </th>
                      <th scope="col" className={tableHeadClass}>
                        Tipo
                      </th>
                      <th scope="col" className={tableHeadClass}>
                        Docente
                      </th>
                      <th scope="col" className={tableHeadClass}>
                        Fecha
                      </th>
                      <th scope="col" className={`${tableHeadClass} text-right`}>
                        Nota
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {worksOfSelected.map((work) => (
                      <tr
                        key={`${work.kind}-${work.id}`}
                        className="transition-colors hover:bg-muted"
                      >
                        <td className={tableCellClass}>
                          <p className="font-medium text-foreground">{work.title}</p>
                        </td>
                        <td className={tableCellClass}>{work.subject}</td>
                        <td className={tableCellClass}>
                          <Chip tone={work.kind === "Evaluación" ? "info" : "muted"}>
                            {work.kind}
                          </Chip>
                        </td>
                        <td className={tableCellClass}>
                          {work.teacher ?? <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className={`${tableCellClass} font-mono text-[12.6px]`}>
                          {formatDate(work.date)}
                        </td>
                        <td
                          className={`${tableCellClass} text-right font-mono text-[12.6px] font-medium text-foreground`}
                        >
                          {work.score}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </PanelTable>
              </TableShell>
            )}
          </SectionCard>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <SectionCard
            title="Tus notas por periodo"
            description="Cada columna es un periodo del año. El promedio es el tuyo, no el del curso."
            bodyClassName="p-0"
          >
            {rows.length === 0 ? (
              <div className="px-[18px] py-5">
                <EmptyHint>Todavía no hay notas registradas para vos.</EmptyHint>
              </div>
            ) : (
              <TableShell>
                <PanelTable className="w-full border-collapse">
                  <caption className="sr-only">
                    Tus notas de cada periodo, con el promedio del año
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className={tableHeadClass}>
                        Materia
                      </th>
                      {periodList.map((period) => (
                        <th key={period.id} scope="col" className={`${tableHeadClass} text-right`}>
                          {period.name}
                          {period.name === currentPeriod ? (
                            <span className="ml-1.5 font-sans text-[10px] tracking-normal text-[var(--head-fg)]/70">
                              Vigente
                            </span>
                          ) : null}
                        </th>
                      ))}
                      <th scope="col" className={`${tableHeadClass} text-right`}>
                        Promedio
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.course_subject_id} className="transition-colors hover:bg-muted">
                        <td className={tableCellClass}>
                          <p className="font-medium text-foreground">{row.subject_name}</p>
                          {row.subject_area ? (
                            <p className="text-[12px] text-muted-foreground">{row.subject_area}</p>
                          ) : null}
                        </td>
                        {periodList.map((period) => {
                          const value = row.grades[period.name];
                          return (
                            <td
                              key={period.id}
                              className={`${tableCellClass} text-right font-mono text-[12.6px]`}
                            >
                              {value === null || value === undefined ? (
                                <span className="text-muted-foreground">—</span>
                              ) : (
                                value.toFixed(2)
                              )}
                            </td>
                          );
                        })}
                        <td
                          className={`${tableCellClass} text-right font-mono text-[12.6px] font-medium text-foreground`}
                        >
                          {row.average !== null ? row.average.toFixed(2) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </PanelTable>
              </TableShell>
            )}
          </SectionCard>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard
              label="Promedio del año"
              value={year !== null ? year.toFixed(2) : "—"}
              delta={`promedio de tus ${rows.length} materias`}
              icon={GraduationCap}
              tone="success"
            />
            <StatCard
              label="Materia más alta"
              value={best !== null ? best.value.toFixed(2) : "—"}
              delta={best ? `${best.name} · el mejor promedio del año` : "sin notas aún"}
              icon={TrendingUp}
              tone="teal"
            />
            <StatCard
              label="Materia más baja"
              value={lowest !== null ? lowest.value.toFixed(2) : "—"}
              delta={lowest ? `${lowest.name} · donde más puedes mejorar` : "sin notas aún"}
              icon={Target}
              tone="warning"
            />
          </div>
        </div>
      )}

      {mode === "todos" && best === null ? (
        <p className="mt-4 flex items-start gap-2 text-[12.5px] text-muted-foreground">
          <BarChart3 className="mt-0.5 size-4 shrink-0" aria-hidden />
          Cuando tus docentes cargen notas, el año completo se arma solo.
        </p>
      ) : null}
    </>
  );
}
