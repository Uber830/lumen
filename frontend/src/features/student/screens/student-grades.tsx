// =============================================================================
// The grades of the student.
// -----------------------------------------------------------------------------
// The screen lives here and not in the route file: the router splits the
// route, and a screen that is not a route can be split with it.
//
// A note on the sheet is not a mystery. It is the work of the student in
// one subject and one period, so the screen says so twice: the average of
// each subject carries the pieces it is made of ("2 tareas · 1
// evaluación"), and the detail below is grouped by subject, with the note
// of the period at the head of its own group.
//
// The screen is kept short on purpose: the figures of the day live in
// "Mi inicio", so here there are only the notes and the work behind them.
// =============================================================================

import { useRouteContext } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BarChart3, TrendingDown, TrendingUp } from "lucide-react";

import {
  Chip,
  EmptyHint,
  MeterRow,
  PageHeader,
  PanelTable,
  RowLine,
  RowList,
  SectionCard,
  TableShell,
  Toolbar,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import { useAcademicPeriods } from "@/features/academics/hooks";
import {
  averageOfPeriod,
  compositionLabel,
  compositionOf,
  currentPeriodName,
  gradedWorks,
  trendOf,
  worksBySubject,
  worksOfPeriod,
  yearAverage,
} from "@/features/student/student-data";
import { useMySubmissions } from "@/features/student/use-my-submissions";
import { useMySubjects } from "@/features/student/use-my-subjects";
import { useMyTeachers } from "@/features/student/use-my-teachers";
import { useStudentEvaluations } from "@/features/student/use-evaluations";
import { formatNumber } from "@/lib/format";
import { useStudentGrades } from "@/lib/grades/student";
import { useTasks } from "@/lib/storage/hooks";
import { cn } from "@/lib/utils";

/** The scale of the grades. */
const MAX_SCORE = 5;

type ViewMode = "periodo" | "todos";

/**
 * A day, written the way it is read.
 *
 * A date without a time ("2026-03-31") is a day of the school, not an
 * instant: it is read as it is written, and the timezone does not move it
 * to the day before.
 */
function formatDay(value: string): string | null {
  const options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" };
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("es-CO", options);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("es-CO", options);
}

/** The dates of a period, written the way they are read. */
function formatRange(start: string | null, end: string | null): string | null {
  if (!start || !end) return null;
  const from = formatDay(start);
  const to = formatDay(end);
  if (!from || !to) return null;
  return `${from} — ${to}`;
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

  // The periods as they are shown: the most recent one first, so the
  // period the student is living in is the first column.
  const displayPeriods = useMemo(() => [...periodList].reverse(), [periodList]);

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

  // The graded works of the period, grouped by the subject they belong
  // to: the group is what ties a note to the pieces it is made of.
  const groups = useMemo(() => {
    const bySubject = worksBySubject(worksOfSelected);
    return rows
      .map((row) => {
        const items = bySubject.get(row.course_subject_id) ?? [];
        return { row, items, composition: compositionOf(items) };
      })
      .filter((group) => group.items.length > 0);
  }, [worksOfSelected, rows]);

  const year = useMemo(() => yearAverage(rows), [rows]);

  // The best and the worst subject of the year: the two figures that
  // say where the student stands.
  const extremes = useMemo(() => {
    const values = rows
      .map((row) => ({ name: row.subject_name, value: row.average }))
      .filter((row): row is { name: string; value: number } => row.value !== null);
    if (values.length === 0) return null;
    return {
      best: values.reduce((top, row) => (row.value > top.value ? row : top)),
      lowest: values.reduce((low, row) => (row.value < low.value ? row : low)),
    };
  }, [rows]);

  const selectedRange = useMemo(() => {
    const period = (periods.data ?? []).find((row) => row.name === selectedPeriod);
    return period ? formatRange(period.start_date, period.end_date) : null;
  }, [periods.data, selectedPeriod]);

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
              {displayPeriods.map((period) => (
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
            description={
              selectedRange ? `${selectedPeriod} · ${selectedRange}` : (selectedPeriod ?? undefined)
            }
          >
            {rows.length === 0 ? (
              <EmptyHint>Todavía no hay notas registradas para vos.</EmptyHint>
            ) : (
              <>
                <div className="space-y-1">
                  {rows.map((row) => {
                    const value = row.grades[selectedPeriod] ?? row.average;
                    const group = groups.find(
                      (entry) => entry.row.course_subject_id === row.course_subject_id,
                    );
                    const percent = value === null ? null : Math.round((value / MAX_SCORE) * 100);
                    return (
                      <MeterRow
                        key={row.course_subject_id}
                        label={row.subject_name}
                        value={value ?? 0}
                        max={MAX_SCORE}
                        display={formatNumber(value)}
                        // The line under the subject says what the note is
                        // made of: the work the student handed in.
                        hint={
                          group ? compositionLabel(group.composition) : "Sin trabajos calificados"
                        }
                        trailing={
                          percent === null ? null : (
                            <span className="ml-1.5 font-sans text-[11.4px] text-muted-foreground/80">
                              {percent}%
                            </span>
                          )
                        }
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
                    {formatNumber(periodAverage)}
                  </span>
                </div>

                <p className="mt-3 text-[12.2px] text-muted-foreground">
                  La nota de cada materia es la que tu docente registró para el periodo. Abajo están
                  los trabajos que ya tienen nota.
                </p>
              </>
            )}
          </SectionCard>

          <SectionCard
            title="Los trabajos que ya tienen nota"
            description="Agrupados por la materia a la que pertenecen"
            bodyClassName="p-0"
          >
            {groups.length === 0 ? (
              <div className="px-[18px] py-5">
                <EmptyHint>
                  En {selectedPeriod || "este periodo"} todavía no hay trabajos calificados.
                </EmptyHint>
              </div>
            ) : (
              groups.map((group) => {
                const note = group.row.grades[selectedPeriod] ?? group.row.average;
                return (
                  <div key={group.row.course_subject_id}>
                    {/* The head of the group: the note of the subject and
                        the pieces it is made of. */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-border bg-muted/60 px-[18px] py-2.5">
                      <span className="text-[13.2px] font-semibold text-foreground">
                        {group.row.subject_name}
                      </span>
                      <span className="text-[12px] text-muted-foreground">
                        {compositionLabel(group.composition)}
                      </span>
                      <span className="ml-auto font-mono text-[12.6px] font-medium text-foreground">
                        {formatNumber(note)}
                      </span>
                    </div>
                    <RowList>
                      {group.items.map((item) => (
                        <RowLine
                          key={`${item.kind}-${item.id}`}
                          title={item.title}
                          detail={item.teacher ?? undefined}
                          className="px-[18px]"
                        >
                          <Chip tone={item.kind === "Evaluación" ? "info" : "muted"}>
                            {item.kind}
                          </Chip>
                          <span className="font-mono text-[12.6px] text-foreground">
                            {item.score}
                          </span>
                        </RowLine>
                      ))}
                    </RowList>
                  </div>
                );
              })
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
                      {displayPeriods.map((period) => (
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
                    {rows.map((row) => {
                      const trend = trendOf(
                        row,
                        displayPeriods.map((period) => period.name),
                      );
                      return (
                        <tr
                          key={row.course_subject_id}
                          className="transition-colors hover:bg-muted"
                        >
                          <td className={tableCellClass}>
                            <p className="font-medium text-foreground">{row.subject_name}</p>
                            {row.subject_area ? (
                              <p className="text-[12px] text-muted-foreground">
                                {row.subject_area}
                              </p>
                            ) : null}
                          </td>
                          {displayPeriods.map((period) => {
                            const value = row.grades[period.name];
                            return (
                              <td
                                key={period.id}
                                className={`${tableCellClass} text-right font-mono text-[12.6px]`}
                              >
                                {formatNumber(value)}
                              </td>
                            );
                          })}
                          <td
                            className={`${tableCellClass} text-right font-mono text-[12.6px] font-medium text-foreground`}
                          >
                            {formatNumber(row.average)}
                            {trend === "up" ? (
                              <TrendingUp
                                className="ml-1 inline size-3.5 align-text-bottom text-success"
                                aria-label="Subió respecto al periodo anterior"
                              />
                            ) : trend === "down" ? (
                              <TrendingDown
                                className="ml-1 inline size-3.5 align-text-bottom text-destructive"
                                aria-label="Bajó respecto al periodo anterior"
                              />
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </PanelTable>
              </TableShell>
            )}
          </SectionCard>

          {extremes ? (
            <SectionCard>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]">
                <span className="flex items-center gap-2">
                  <span className="text-muted-foreground">Promedio del año</span>
                  <span className="font-mono text-[16px] font-bold tracking-[-0.02em]">
                    {formatNumber(year)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <TrendingUp className="size-4 text-success" aria-hidden />
                  <span className="text-muted-foreground">Tu mejor materia</span>
                  <span className="font-medium">{extremes.best.name}</span>
                  <span className="font-mono text-[12.6px]">
                    {formatNumber(extremes.best.value)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <TrendingDown className="size-4 text-destructive" aria-hidden />
                  <span className="text-muted-foreground">Donde más puedes mejorar</span>
                  <span className="font-medium">{extremes.lowest.name}</span>
                  <span className="font-mono text-[12.6px]">
                    {formatNumber(extremes.lowest.value)}
                  </span>
                </span>
              </div>
            </SectionCard>
          ) : null}
        </div>
      )}

      {mode === "todos" && extremes === null ? (
        <p className="mt-4 flex items-start gap-2 text-[12.5px] text-muted-foreground">
          <BarChart3 className="mt-0.5 size-4 shrink-0" aria-hidden />
          Cuando tus docentes cargen notas, el año completo se arma solo.
        </p>
      ) : null}
    </>
  );
}
