// =============================================================================
// The tasks of the student.
// -----------------------------------------------------------------------------
// The screen lives here and not in the route file: the router splits the
// route, and a screen that is not a route can be split with it.
//
// A task is a job the student hands in: a file, a photo, a written answer.
// It is not an exam. The evaluations live in their own screen
// ("/estudiante/evaluaciones") with their own words, so nothing here reads
// like a test: "Entregar", never "Rendir".
// =============================================================================

import { useNavigate, useRouteContext, useSearch } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ClipboardList, Paperclip, X } from "lucide-react";

import {
  Button,
  Chip,
  Pagination,
  EmptyState,
  PageHeader,
  PanelTable,
  SearchField,
  SectionCard,
  SelectField,
  TableShell,
  Toolbar,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import { SubmissionDialog } from "@/features/student/submission-dialog";
import { urgencyOf } from "@/features/student/student-data";
import type { StudentTaskRow } from "@/features/student/types";
import { useMySubmissions } from "@/features/student/use-my-submissions";
import { useMySubjects } from "@/features/student/use-my-subjects";
import { usePaginated } from "@/lib/use-paginated";
import { useTasks } from "@/lib/storage/hooks";
import type { TaskSubmission } from "@/lib/storage/types";

function formatDate(value: string | null): string {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : date.toLocaleDateString("es-CO");
}

/** The state of a delivery of a task, in the words the reader knows. */
function taskStatus(submission: TaskSubmission | undefined): {
  label: string;
  tone: StudentTaskRow["statusTone"];
} {
  if (!submission) return { label: "Pendiente", tone: "warn" };
  if (submission.status === "draft") return { label: "Borrador", tone: "muted" };
  if (submission.status === "submitted") return { label: "Entregada", tone: "info" };
  if (submission.status === "graded") return { label: "Calificada", tone: "ok" };
  return { label: "Devuelta", tone: "danger" };
}

/** The order of the tasks: the ones that are due first come first. */
function dueValue(dueAt: string | null): number {
  if (!dueAt) return Number.POSITIVE_INFINITY;
  const time = new Date(dueAt).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

export function Tareas() {
  const { session } = useRouteContext({ from: "/estudiante/tareas" });
  const schoolId = session.primarySchoolId;
  const studentId = session.user.id;

  const [query, setQuery] = useState("");
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);

  // The subject the list is filtered by lives in the address: the filter
  // can arrive from "Mis materias" and the reader can change it here.
  const navigate = useNavigate({ from: "/estudiante/tareas" });
  const { materia } = useSearch({ from: "/estudiante/tareas" });
  const subjectId = materia ?? "all";

  const tasks = useTasks(schoolId);
  const submissions = useMySubmissions(schoolId);
  const subjects = useMySubjects(schoolId, studentId);

  const submissionByTaskId = useMemo(
    () => new Map((submissions.data ?? []).map((submission) => [submission.task_id, submission])),
    [submissions.data],
  );

  const rows = useMemo<StudentTaskRow[]>(() => {
    const list: StudentTaskRow[] = [];

    for (const task of tasks.data ?? []) {
      const submission = submissionByTaskId.get(task.id);
      const status = taskStatus(submission);
      list.push({
        id: task.id,
        title: task.title,
        subject: task.course_subject_label,
        courseSubjectId: task.course_subject_id,
        dueAt: task.due_at,
        delivered: Boolean(submission && submission.status !== "draft"),
        hasFile: Boolean(submission?.file_path),
        statusLabel: status.label,
        statusTone: status.tone,
      });
    }

    return list.sort(
      (a, b) => dueValue(a.dueAt) - dueValue(b.dueAt) || a.title.localeCompare(b.title),
    );
  }, [tasks.data, submissionByTaskId]);

  const subjectOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const subject of subjects.items) names.set(subject.id, subject.subject_name);
    for (const row of rows) {
      if (!names.has(row.courseSubjectId)) names.set(row.courseSubjectId, row.subject);
    }
    return [...names.entries()].map(([id, name]) => ({ id, name }));
  }, [subjects.items, rows]);

  // The name of the subject the list is filtered by, when it is filtered.
  const filteredSubject = subjectOptions.find((option) => option.id === subjectId) ?? null;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (subjectId !== "all" && row.courseSubjectId !== subjectId) return false;
      if (!needle) return true;
      return row.title.toLowerCase().includes(needle) || row.subject.toLowerCase().includes(needle);
    });
  }, [rows, query, subjectId]);

  // The list is cut in pages, the same way the lists of the admin are.
  const page = usePaginated(visible);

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

  const openTask = (tasks.data ?? []).find((task) => task.id === openTaskId) ?? null;
  const openSubmission = openTask ? (submissionByTaskId.get(openTask.id) ?? null) : null;

  const pendingCount = rows.filter((row) => !row.delivered).length;

  return (
    <>
      <PageHeader
        title="Tareas"
        subtitle="Los trabajos que te asignan tus docentes y que entregas con un archivo o un escrito."
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Buscar por tarea o materia"
            label="Buscar por tarea o materia"
            className="w-full max-w-[280px]"
          />

          <SelectField
            value={subjectId}
            onChange={(value) => {
              void navigate({
                to: "/estudiante/tareas",
                search: value === "all" ? {} : { materia: value },
              });
            }}
            label="Filtrar por materia"
            options={[
              { id: "all", label: "Todas las materias" },
              ...subjectOptions.map((subject) => ({ id: subject.id, label: subject.name })),
            ]}
          />

          {filteredSubject ? (
            <span className="inline-flex items-center gap-1.5 rounded-idx bg-primary-soft px-[9px] py-[3px] text-[11.8px] font-medium text-primary">
              {filteredSubject.name}
              <button
                type="button"
                onClick={() => void navigate({ to: "/estudiante/tareas", search: {} })}
                className="inline-flex items-center rounded-idx hover:bg-primary/10"
                title="Ver las tareas de todas las materias"
              >
                <X className="size-3.5" aria-hidden />
                <span className="sr-only">Quitar el filtro de materia</span>
              </button>
            </span>
          ) : null}

          <div className="ml-auto flex items-center gap-2">
            {pendingCount > 0 ? <Chip tone="warn">{pendingCount} por entregar</Chip> : null}
            <Chip tone="muted">{rows.length} tareas</Chip>
          </div>
        </Toolbar>

        {tasks.isLoading ? (
          <div className="px-[18px] py-4" aria-hidden>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center gap-4 py-[11px]">
                <span className="h-[11px] w-[200px] animate-pulse rounded bg-muted" />
                <span className="h-[11px] w-[130px] animate-pulse rounded bg-muted" />
                <span className="h-[18px] w-[84px] animate-pulse rounded-idx bg-muted" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No hay tareas asignadas"
            description="Cuando tus docentes publiquen un trabajo, aparecerá aquí con su fecha de entrega."
          />
        ) : (
          <>
            <TableShell>
              <PanelTable className="w-full border-collapse">
                <caption className="sr-only">
                  Las tareas de tus docentes, con su fecha de entrega y su estado
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={tableHeadClass}>
                      Tarea
                    </th>
                    <th scope="col" className={tableHeadClass}>
                      Materia
                    </th>
                    <th scope="col" className={tableHeadClass}>
                      Vence
                    </th>
                    <th scope="col" className={tableHeadClass}>
                      Estado
                    </th>
                    <th scope="col" className={`${tableHeadClass} text-right`}>
                      Acción
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {page.visible.map((row) => {
                    const urgency = urgencyOf(row.dueAt);
                    // Only the tasks that are still owed carry a warning:
                    // a task that is already in does not become late.
                    const urgent = !row.delivered && urgency.tone !== "muted";
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-muted">
                        <td className={tableCellClass}>
                          <p className="font-medium text-foreground">{row.title}</p>
                          {row.hasFile ? (
                            <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
                              <Paperclip className="size-3" aria-hidden />
                              con archivo adjunto
                            </p>
                          ) : null}
                        </td>
                        <td className={tableCellClass}>{row.subject}</td>
                        <td className={`${tableCellClass} font-mono text-[12.6px]`}>
                          {formatDate(row.dueAt)}
                          {urgent ? (
                            <span className="ml-2 font-sans text-[11.5px] text-muted-foreground">
                              {urgency.label}
                            </span>
                          ) : null}
                        </td>
                        <td className={tableCellClass}>
                          <Chip tone={row.statusTone} dot>
                            {row.statusLabel}
                          </Chip>
                        </td>
                        <td className={`${tableCellClass} text-right`}>
                          <Button variant="ghost" size="sm" onClick={() => setOpenTaskId(row.id)}>
                            {row.delivered ? "Ver entrega" : "Entregar"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </PanelTable>
            </TableShell>

            {visible.length === 0 ? (
              <p className="px-[18px] py-6 text-[13px] text-muted-foreground">
                Ninguna tarea coincide con la búsqueda.
              </p>
            ) : null}

            <Pagination
              page={page.page}
              pageCount={page.pageCount}
              total={page.total}
              pageSize={page.pageSize}
              onPageChange={page.setPage}
            />
          </>
        )}
      </SectionCard>

      {/* The delivery of a task: the file and the comment. */}
      {openTask ? (
        <SubmissionDialog
          key={openTask.id}
          task={openTask}
          submission={openSubmission}
          schoolId={schoolId}
          onClose={() => setOpenTaskId(null)}
        />
      ) : null}
    </>
  );
}
