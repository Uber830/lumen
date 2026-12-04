// =============================================================================
// The material of the subjects of the student.
// -----------------------------------------------------------------------------
// The screen is finished and it works: the content the teachers post on
// their course subjects, the marks of reading and the filter of one
// subject.
//
// It is not an entry of the student's menu and nothing of the panel links
// to it: the material is a feature that waits for its moment, and until
// then the student has no area of their own for it. When the feature
// enters, the way in is one entry of the menu
// (`lib/navigation/estudiante.ts`) and, if it is wanted, the link of the
// home that used to be here.
//
// The route stays reachable: the screen answers, it filters by subject and
// it keeps the marks of reading.
// =============================================================================

import { createFileRoute, Link, useRouteContext, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Circle, ExternalLink, FileText, Link2, Video, X } from "lucide-react";

import { PageHeader, SectionCard, StatCard } from "@/components/ui-kit";
import { StatusBadge } from "@/components/status-badge";
import {
  useMarkContentCompleted,
  useMyContent,
  useMyContentProgress,
  useUnmarkContentCompleted,
} from "@/features/student/use-my-content";
import { useMySubjects } from "@/features/student/use-my-subjects";

export const Route = createFileRoute("/estudiante/materiales")({
  head: () => ({
    meta: [
      { title: "Materiales — Lumen" },
      {
        name: "description",
        content: "Material de tus materias y tu progreso de lectura.",
      },
      { property: "og:title", content: "Materiales — Lumen" },
      {
        property: "og:description",
        content: "Clases, lecturas y recursos de tus docentes.",
      },
    ],
  }),
  // The screen can be opened for one subject: the link that sends the
  // student here with the subject already chosen.
  validateSearch: (search: Record<string, unknown>): { materia?: string } => ({
    materia: typeof search.materia === "string" ? search.materia : undefined,
  }),
  component: Materiales,
});

const KIND_META = {
  document: { label: "Documento", icon: FileText },
  video: { label: "Video", icon: Video },
  link: { label: "Enlace", icon: Link2 },
  text: { label: "Texto", icon: FileText },
} as const;

function Materiales() {
  const { session } = useRouteContext({ from: "/estudiante/materiales" });
  const schoolId = session.primarySchoolId;
  const { materia } = useSearch({ from: "/estudiante/materiales" });

  const content = useMyContent(schoolId);
  const progress = useMyContentProgress(schoolId);
  const subjects = useMySubjects(schoolId, session.user.id);
  const mark = useMarkContentCompleted(schoolId ?? "");
  const unmark = useUnmarkContentCompleted(schoolId ?? "");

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

  // The screen can be opened for one subject: "Mis materias" sends the
  // student here with the subject already chosen.
  const allItems = content.data ?? [];
  const items = materia ? allItems.filter((item) => item.course_subject_id === materia) : allItems;
  const completedIds = new Set((progress.data ?? []).map((row) => row.content_item_id));
  const completedCount = items.filter((item) => completedIds.has(item.id)).length;
  const subject = subjects.items.find((item) => item.id === materia);
  const subjectName = subject ? `${subject.course_name} - ${subject.subject_name}` : null;

  return (
    <>
      <PageHeader
        title="Materiales"
        subtitle={subjectName ? `El material de ${subjectName}` : "El contenido de tus materias"}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Materiales" value={String(items.length)} tone="primary" />
        <StatCard
          label="Completados"
          value={String(completedCount)}
          delta={`de ${items.length} disponibles`}
          tone="success"
        />
        <StatCard
          label="Pendientes"
          value={String(items.length - completedCount)}
          delta="Marcá los que ya leíste"
          tone={items.length - completedCount > 0 ? "warning" : "success"}
        />
      </div>

      <SectionCard
        title="Material disponible"
        description="El material vive dentro de la plataforma: se consulta aquí y no se descarga."
        bodyClassName="p-0"
      >
        {materia ? (
          <div className="flex items-center gap-2 border-b border-border px-5 py-2.5">
            <span className="text-[12.5px] text-muted-foreground">Mostrando solo:</span>
            <span className="inline-flex items-center gap-1.5 rounded-idx bg-primary-soft px-[9px] py-[3px] text-[11.8px] font-medium text-primary">
              {subjectName ?? "Una materia"}
              <Link
                to="/estudiante/materiales"
                className="inline-flex items-center rounded-idx hover:bg-primary/10"
                title="Ver el material de todas las materias"
              >
                <X className="size-3.5" aria-hidden />
                <span className="sr-only">Quitar el filtro de materia</span>
              </Link>
            </span>
          </div>
        ) : null}
        {content.isLoading ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">Cargando materiales...</p>
        ) : content.error ? (
          <p role="alert" className="px-5 py-6 text-sm text-destructive">
            {content.error.message}
          </p>
        ) : items.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">
            {materia
              ? "Esta materia todavía no tiene material publicado."
              : "Todavia no hay materiales publicados en tus materias."}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => {
              const meta = KIND_META[item.kind] ?? KIND_META.text;
              const Icon = meta.icon;
              const completed = completedIds.has(item.id);
              return (
                <li key={item.id} className="px-5 py-4">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold">{item.title}</p>
                        <StatusBadge tone="info">
                          <Icon className="size-3" /> {meta.label}
                        </StatusBadge>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.subject_name}
                        {item.course_name ? ` · ${item.course_name}` : ""}
                      </p>
                      {item.description ? (
                        <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                      ) : null}
                      {item.kind === "text" && item.body ? (
                        <p className="mt-2 whitespace-pre-line rounded-lg border border-border bg-muted/40 p-3 text-sm">
                          {item.body}
                        </p>
                      ) : null}
                      {!item.external_url && item.storage_path ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Disponible dentro de la plataforma.
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      {/* El material se consulta en la plataforma: no se
                          descarga. Solo el enlace externo se abre. */}
                      {item.external_url ? (
                        <a
                          href={item.external_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
                        >
                          <ExternalLink className="size-3.5" /> Abrir
                        </a>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => (completed ? unmark.mutate(item.id) : mark.mutate(item.id))}
                        disabled={mark.isPending || unmark.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-soft disabled:opacity-60"
                      >
                        {completed ? (
                          <>
                            <CheckCircle2 className="size-3.5" /> Completado
                          </>
                        ) : (
                          <>
                            <Circle className="size-3.5" /> Marcar como leído
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      {mark.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {mark.error.message}
        </p>
      ) : null}
      {unmark.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {unmark.error.message}
        </p>
      ) : null}
    </>
  );
}
