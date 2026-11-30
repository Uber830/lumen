import { useRouteContext, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ClipboardList, FileText, Link2, Plus, Trash2, Video, Users } from "lucide-react";
import {
  Button,
  EmptyState,
  PageHeader,
  Pagination,
  PanelTable,
  SectionCard,
  SegmentedControl,
  tableHeadClass,
  tableCellClass,
} from "@/components/ui-kit";
import { Select } from "@/components/select-field";
import { ConfirmDialog, useDeleteConfirmation } from "@/components/confirm-dialog";
import { StatusBadge } from "@/components/status-badge";
import {
  useContentItems,
  useDeleteContentItem,
  useTasks,
  useDeleteTask,
  type ContentItem,
} from "@/lib/storage/hooks";
import { useAcademicPeriods } from "@/features/academics/hooks";
import {
  useMyCourseSubjects,
  type MyCourseSubject,
} from "@/features/teacher/use-my-course-subjects";
import { NewContentDialog } from "@/features/teacher/activities/new-content-dialog";
import { useCourseRoster } from "@/features/teacher/use-course-roster";
import { GradeGrid } from "@/features/teacher/grade-grid";
import { usePaginated } from "@/features/teacher/use-paginated";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/docente/materia")({
  validateSearch: (search: Record<string, unknown>): { materia?: string } => ({
    // The class that is opened: "Mis clases" sends the teacher to the
    // matter they picked, not to the first one of the list.
    materia: typeof search.materia === "string" ? search.materia : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Materia — Lumen" },
      {
        name: "description",
        content: "Contenido, tareas, evaluaciones, estudiantes y calificaciones de la materia.",
      },
      { property: "og:title", content: "Materia — Lumen" },
      {
        property: "og:description",
        content: "Panel completo de la materia para el docente.",
      },
    ],
  }),
  component: Materia,
});

const tabs = ["Contenido", "Tareas", "Estudiantes", "Calificaciones"] as const;
type Tab = (typeof tabs)[number];

const contentIcons: Record<ContentItem["kind"], typeof FileText> = {
  document: FileText,
  video: Video,
  link: Link2,
  text: FileText,
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-CO");
}

function Materia() {
  const { session } = useRouteContext({ from: "/docente/materia" });
  const { materia: requestedId } = Route.useSearch();
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("Contenido");

  // The matter that is opened: the one the link asked for, the one the
  // teacher picked, or the first of the list.
  const effectiveId =
    pickedId && myCourseSubjects.items.some((cs) => cs.id === pickedId)
      ? pickedId
      : requestedId && myCourseSubjects.items.some((cs) => cs.id === requestedId)
        ? requestedId
        : (myCourseSubjects.items[0]?.id ?? "");
  const selected = myCourseSubjects.items.find((cs) => cs.id === effectiveId) ?? null;

  if (!schoolId) {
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
        title={selected ? selected.subject_name : "Materia"}
        subtitle={selected ? selected.course_name : "Seleccioná una materia"}
        actions={
          <Select
            aria-label="Materia"
            disabled={myCourseSubjects.items.length === 0}
            value={effectiveId}
            onChange={setPickedId}
            placeholder="Elegí una materia"
            emptyLabel="Sin materias"
            options={myCourseSubjects.items.map((cs) => ({
              value: cs.id,
              label: `${cs.subject_name} · ${cs.course_name}`,
              hint: `${cs.enrolled_students} estudiantes`,
            }))}
            className="w-full max-w-[280px]"
          />
        }
      />

      {myCourseSubjects.isLoading ? (
        <SectionCard>
          <p className="text-sm text-muted-foreground">Cargando tus materias...</p>
        </SectionCard>
      ) : myCourseSubjects.items.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={FileText}
            title="Todavía no tenés materias asignadas"
            description="El administrador del colegio te asigna a un curso y materia desde la vista de asignaciones."
          />
        </SectionCard>
      ) : !selected ? null : (
        <>
          <SegmentedControl
            className="mb-4 w-fit max-w-full overflow-x-auto"
            ariaLabel="Secciones de la materia"
            options={tabs.map((t) => ({ id: t, label: t }))}
            value={tab}
            onChange={(id) => setTab(id as Tab)}
          />

          {tab === "Contenido" && <ContenidoTab schoolId={schoolId} courseSubject={selected} />}
          {tab === "Tareas" && <TareasTab schoolId={schoolId} courseSubject={selected} />}
          {tab === "Estudiantes" && <EstudiantesTab schoolId={schoolId} courseSubject={selected} />}
          {tab === "Calificaciones" && (
            <CalificacionesTab schoolId={schoolId} courseSubject={selected} />
          )}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Contenido
// ---------------------------------------------------------------------------

function ContenidoTab({
  schoolId,
  courseSubject,
}: {
  schoolId: string;
  courseSubject: MyCourseSubject;
}) {
  const items = useContentItems(schoolId, courseSubject.id);
  const deleteItem = useDeleteContentItem(schoolId);

  // The new content is written in a dialog: the material of a course
  // subject is published without leaving the list.
  const [open, setOpen] = useState(false);

  // The deletion asks for confirmation with the shared modal.
  const itemToDelete = useDeleteConfirmation();

  return (
    <SectionCard
      title="Material de la materia"
      actions={
        <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>
          Nuevo contenido
        </Button>
      }
      bodyClassName="p-0"
    >
      {items.isLoading ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">Cargando contenido...</p>
      ) : items.error ? (
        <p role="alert" className="px-5 py-6 text-sm text-destructive">
          {items.error.message}
        </p>
      ) : (items.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={FileText}
          title="Aún no hay material publicado"
          description='Usá "Nuevo contenido" para crear el primero.'
        />
      ) : (
        <ul className="divide-y divide-border">
          {items.data?.map((c) => {
            const Icon = contentIcons[c.kind];
            return (
              <li
                key={c.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
                  <span className="truncate text-sm font-medium">{c.title}</span>
                </span>
                <div className="flex items-center gap-2">
                  <StatusBadge tone="info">{c.kind}</StatusBadge>
                  <button
                    type="button"
                    onClick={() =>
                      itemToDelete.ask({
                        id: c.id,
                        title: `el contenido "${c.title}"`,
                        description: "El material deja de estar disponible para los estudiantes.",
                      })
                    }
                    disabled={deleteItem.isPending}
                    className="rounded-idx border border-border p-1.5 text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive-soft hover:text-destructive disabled:opacity-60"
                    aria-label={`Eliminar ${c.title}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <NewContentDialog
        open={open}
        onClose={() => setOpen(false)}
        schoolId={schoolId}
        courseSubjectId={courseSubject.id}
      />
      <ConfirmDialog
        open={itemToDelete.target !== null}
        title={`Eliminar ${itemToDelete.target?.title ?? ""}`}
        description={itemToDelete.target?.description}
        pending={deleteItem.isPending}
        onCancel={itemToDelete.close}
        onConfirm={() => {
          const id = itemToDelete.target?.id;
          if (!id) return;
          deleteItem.mutate(id, { onSuccess: itemToDelete.close });
        }}
      />
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------
// Tareas
// ---------------------------------------------------------------------------

function TareasTab({
  schoolId,
  courseSubject,
}: {
  schoolId: string;
  courseSubject: MyCourseSubject;
}) {
  const tasks = useTasks(schoolId, courseSubject.id);
  const deleteTask = useDeleteTask(schoolId);

  // The list is cut in pages, the same way the lists of the admin are.
  const { visible, page, pageCount, total, pageSize, setPage } = usePaginated(tasks.data ?? []);

  // The deletion asks for confirmation with the shared modal.
  const taskToDelete = useDeleteConfirmation();

  return (
    <SectionCard
      title="Tareas asignadas"
      actions={
        <Button size="sm" icon={Plus} to="/docente/tareas/nueva">
          Nueva tarea
        </Button>
      }
      bodyClassName="p-0"
    >
      {tasks.isLoading ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">Cargando tareas...</p>
      ) : tasks.error ? (
        <p role="alert" className="px-5 py-6 text-sm text-destructive">
          {tasks.error.message}
        </p>
      ) : (tasks.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No hay tareas en esta materia"
          description='Usá "Nueva tarea" para crear la primera.'
        />
      ) : (
        <>
          <PanelTable className="w-full border-collapse">
            <caption className="sr-only">
              Las tareas asignadas en {courseSubject.course_name}.
            </caption>
            <thead>
              <tr>
                <th scope="col" className={tableHeadClass}>
                  Tarea
                </th>
                <th scope="col" className={tableHeadClass}>
                  Vence
                </th>
                <th scope="col" className={tableHeadClass}>
                  Puntaje
                </th>
                <th scope="col" className={tableHeadClass}>
                  Entregas
                </th>
                <th scope="col" className={tableHeadClass}>
                  Estado
                </th>
                <th scope="col" className={cn(tableHeadClass, "w-[72px]")}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((t) => {
                const overdue = t.due_at ? new Date(t.due_at) < new Date() : false;
                return (
                  <tr key={t.id} className="border-t border-border">
                    <td className={cn(tableCellClass, "font-medium")}>{t.title}</td>
                    <td className={cn(tableCellClass, "text-muted-foreground")}>
                      {formatDate(t.due_at)}
                    </td>
                    <td className={cn(tableCellClass, "font-mono")}>{t.max_score ?? "\u2014"}</td>
                    <td className={cn(tableCellClass, "font-mono")}>{t.pending_submissions}</td>
                    <td className={tableCellClass}>
                      <StatusBadge tone={overdue ? "danger" : "warning"}>
                        {overdue ? "Vencida" : "Activa"}
                      </StatusBadge>
                    </td>
                    <td className={cn(tableCellClass, "text-right")}>
                      <button
                        type="button"
                        onClick={() =>
                          taskToDelete.ask({
                            id: t.id,
                            title: `la tarea "${t.title}"`,
                            description:
                              "Se borra la tarea y las entregas que los estudiantes ya hayan enviado.",
                          })
                        }
                        disabled={deleteTask.isPending}
                        className="rounded-idx border border-border p-1.5 text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive-soft hover:text-destructive disabled:opacity-60"
                        aria-label={`Eliminar ${t.title}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </PanelTable>
          <Pagination
            page={page}
            pageCount={pageCount}
            total={total}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </>
      )}
      <ConfirmDialog
        open={taskToDelete.target !== null}
        title={`Eliminar ${taskToDelete.target?.title ?? ""}`}
        description={taskToDelete.target?.description}
        pending={deleteTask.isPending}
        onCancel={taskToDelete.close}
        onConfirm={() => {
          const id = taskToDelete.target?.id;
          if (!id) return;
          deleteTask.mutate(id, { onSuccess: taskToDelete.close });
        }}
      />
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------
// Estudiantes
// ---------------------------------------------------------------------------

function EstudiantesTab({
  schoolId,
  courseSubject,
}: {
  schoolId: string;
  courseSubject: MyCourseSubject;
}) {
  const roster = useCourseRoster(schoolId, courseSubject.course_id);

  // The list is cut in pages, the same way the lists of the admin are.
  const { visible, page, pageCount, total, pageSize, setPage } = usePaginated(roster.students);

  return (
    <SectionCard title={`Estudiantes de ${courseSubject.course_name}`} bodyClassName="p-0">
      {roster.isLoading ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">Cargando estudiantes...</p>
      ) : roster.isError ? (
        <p role="alert" className="px-5 py-6 text-sm text-destructive">
          {roster.error?.message ?? "No se pudieron cargar los estudiantes."}
        </p>
      ) : roster.students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No hay estudiantes inscriptos en este curso"
          description="El administrador inscribe a los estudiantes del curso; cuando lo haga, aparecen acá."
        />
      ) : (
        <>
          <PanelTable className="w-full border-collapse">
            <caption className="sr-only">
              Los estudiantes inscriptos en {courseSubject.course_name}.
            </caption>
            <thead>
              <tr>
                <th scope="col" className={tableHeadClass}>
                  Estudiante
                </th>
                <th scope="col" className={tableHeadClass}>
                  Correo
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => (
                <tr key={s.studentId} className="border-t border-border">
                  <td className={cn(tableCellClass, "font-medium")}>{s.name}</td>
                  <td className={cn(tableCellClass, "text-muted-foreground")}>
                    {s.email ?? "\u2014"}
                  </td>
                </tr>
              ))}
            </tbody>
          </PanelTable>
          <Pagination
            page={page}
            pageCount={pageCount}
            total={total}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </>
      )}
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------
// Calificaciones
// ---------------------------------------------------------------------------

function CalificacionesTab({
  schoolId,
  courseSubject,
}: {
  schoolId: string;
  courseSubject: MyCourseSubject;
}) {
  const periods = useAcademicPeriods(schoolId);
  const [pickedPeriodId, setPickedPeriodId] = useState<string | null>(null);

  const defaultPeriodId = (periods.data?.find((p) => p.is_current) ?? periods.data?.[0])?.id ?? "";
  const periodId =
    pickedPeriodId && (periods.data ?? []).some((p) => p.id === pickedPeriodId)
      ? pickedPeriodId
      : defaultPeriodId;

  return (
    <SectionCard
      title="Grilla de calificaciones"
      actions={
        <Select
          aria-label="Período"
          disabled={periods.isLoading || (periods.data?.length ?? 0) === 0}
          value={periodId}
          onChange={setPickedPeriodId}
          placeholder="Elegí un período"
          emptyLabel="Sin períodos"
          options={(periods.data ?? []).map((p) => ({
            value: p.id,
            label: p.is_current ? `${p.name} (actual)` : p.name,
          }))}
          className="w-full max-w-[220px]"
        />
      }
      bodyClassName="p-0"
    >
      {periods.isLoading ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">Cargando períodos...</p>
      ) : !periodId ? (
        <EmptyState
          icon={ClipboardList}
          title="No hay períodos académicos definidos"
          description="El administrador los crea desde la vista de períodos."
        />
      ) : (
        <GradeGrid
          schoolId={schoolId}
          courseSubjectId={courseSubject.id}
          courseId={courseSubject.course_id}
          courseName={courseSubject.course_name}
          periodId={periodId}
          periodName={(periods.data ?? []).find((p) => p.id === periodId)?.name ?? "Periodo"}
        />
      )}
    </SectionCard>
  );
}
