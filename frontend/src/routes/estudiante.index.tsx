import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { useMemo } from "react";
import { BookOpen, Clock, GraduationCap } from "lucide-react";

import { Chip, EmptyHint, PageHeader, SectionCard, StatCard } from "@/components/ui-kit";
import { useAcademicPeriods } from "@/features/academics/hooks";
import {
  averageOfPeriod,
  currentPeriodName,
  pendingTasks,
  urgencyOf,
} from "@/features/student/student-data";
import { useMyContent } from "@/features/student/use-my-content";
import { useMySubmissions } from "@/features/student/use-my-submissions";
import { useMySubjects } from "@/features/student/use-my-subjects";
import { useStudentGrades } from "@/lib/grades/student";
import { useLibrary } from "@/lib/library/library";
import { useTasks } from "@/lib/storage/hooks";

export const Route = createFileRoute("/estudiante/")({
  head: () => ({
    meta: [
      { title: "Mi inicio — Lumen" },
      {
        name: "description",
        content: "Tu promedio, tus tareas pendientes y lo último que leíste.",
      },
      { property: "og:title", content: "Mi inicio — Lumen" },
      {
        property: "og:description",
        content: "Resumen de tu día: promedio, tareas pendientes y lo último que leíste.",
      },
    ],
  }),
  component: StudentHome,
});

/** The first name, for a friendly greeting. */
function firstName(fullName: string | null | undefined): string {
  if (!fullName) return "";
  return fullName.trim().split(/\s+/)[0] ?? "";
}

/** The kind of a piece of material, written the way a person says it. */
const KIND_LABELS: Record<string, string> = {
  document: "Documento",
  video: "Video",
  link: "Enlace",
  text: "Texto",
};

export function StudentHome() {
  const { session } = useRouteContext({ from: "/estudiante/" });
  const schoolId = session.primarySchoolId;
  const studentId = session.user.id;

  const subjects = useMySubjects(schoolId, studentId);
  const tasks = useTasks(schoolId);
  const submissions = useMySubmissions(schoolId);
  const grades = useStudentGrades(schoolId, studentId);
  const periods = useAcademicPeriods(schoolId);
  const content = useMyContent(schoolId);
  const library = useLibrary({ q: "", area: "all", page: 1 });

  // The period the school is in: the average of it is the figure the
  // student reads first.
  const periodName = useMemo(
    () => currentPeriodName(periods.data ?? []) ?? grades.data?.periods.at(-1)?.name ?? null,
    [periods.data, grades.data],
  );

  const periodAverage = useMemo(
    () => (periodName ? averageOfPeriod(grades.data?.rows ?? [], periodName) : null),
    [grades.data, periodName],
  );

  const owed = useMemo(
    () => pendingTasks(tasks.data ?? [], submissions.data ?? []),
    [tasks.data, submissions.data],
  );

  // The last pieces the student read: the newest ones come first.
  const recent = useMemo(
    () =>
      [...(content.data ?? [])].sort((a, b) => b.posted_at.localeCompare(a.posted_at)).slice(0, 4),
    [content.data],
  );

  const areaOf = useMemo(() => {
    const byCourseSubject = new Map(
      subjects.items.map((subject) => [subject.id, subject.subject_area]),
    );
    return (courseSubjectId: string): string | null => byCourseSubject.get(courseSubjectId) ?? null;
  }, [subjects.items]);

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

  const greeting = firstName(session.profile?.full_name);
  const libraryTotal = library.data?.total ?? 0;

  return (
    <>
      <PageHeader
        title={greeting ? `Hola, ${greeting}` : "Mi inicio"}
        subtitle={`Tenés ${owed.length} tareas pendientes y ${libraryTotal} recursos en tu biblioteca.`}
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Promedio del periodo"
          value={periodAverage !== null ? periodAverage.toFixed(2) : "—"}
          delta="en tus materias"
          icon={GraduationCap}
          tone="success"
          loading={grades.isLoading}
        />
        <StatCard
          label="Tareas pendientes"
          value={String(owed.length)}
          delta={owed.length > 0 ? "por entregar" : "todo al día"}
          icon={Clock}
          tone={owed.length > 0 ? "warning" : "success"}
          loading={tasks.isLoading || submissions.isLoading}
        />
        <StatCard
          label="Recursos en la biblioteca"
          value={String(libraryTotal)}
          delta="disponibles en tu colegio"
          icon={BookOpen}
          tone="primary"
          loading={library.isLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard
          title="Continúa donde lo dejaste"
          description="Tus recursos más recientes"
          leading={
            <Link
              to="/estudiante/materiales"
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              Ver materiales
            </Link>
          }
          bodyClassName="p-0"
        >
          {content.isLoading ? (
            <p className="px-[18px] py-6 text-[13px] text-muted-foreground">
              Cargando tus materiales...
            </p>
          ) : content.isError ? (
            <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
              {content.error.message}
            </p>
          ) : recent.length === 0 ? (
            <div className="px-[18px] py-5">
              <EmptyHint>Todavía no hay material publicado en tus materias.</EmptyHint>
            </div>
          ) : (
            <ul>
              {recent.map((item) => {
                const area = areaOf(item.course_subject_id);
                const line = [area, item.course_name].filter(Boolean).join(" · ");
                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 border-b border-border px-[18px] py-3 last:border-b-0"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-idx bg-muted">
                      <BookOpen
                        className="size-4 text-muted-foreground"
                        strokeWidth={1.9}
                        aria-hidden
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.4px] font-medium text-foreground">
                        {item.title}
                      </p>
                      <p className="truncate text-[12px] text-muted-foreground">
                        {line || item.subject_name}
                      </p>
                    </div>
                    <Chip tone="muted">{KIND_LABELS[item.kind] ?? "Texto"}</Chip>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Próximas entregas"
          description="Tareas de tus docentes"
          leading={
            <Link
              to="/estudiante/tareas"
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              Ver tareas
            </Link>
          }
          bodyClassName="p-0"
        >
          {tasks.isLoading || submissions.isLoading ? (
            <p className="px-[18px] py-6 text-[13px] text-muted-foreground">
              Cargando tus tareas...
            </p>
          ) : owed.length === 0 ? (
            <div className="px-[18px] py-5">
              <EmptyHint>No tenés tareas pendientes. Todo al día.</EmptyHint>
            </div>
          ) : (
            <ul>
              {owed.map((task) => {
                const urgency = urgencyOf(task.due_at);
                return (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 border-b border-border px-[18px] py-3 last:border-b-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.4px] font-medium text-foreground">
                        {task.title}
                      </p>
                      <p className="truncate text-[12px] text-muted-foreground">
                        {task.course_subject_label}
                      </p>
                    </div>
                    <Chip tone={urgency.tone}>{urgency.label}</Chip>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
