import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { ClipboardList } from "lucide-react";
import { useState } from "react";

import { Select } from "@/components/select-field";
import { Chip, EmptyState, PageHeader, SectionCard, Toolbar } from "@/components/ui-kit";
import { useAcademicPeriods } from "@/features/academics/hooks";
import { GradeGrid } from "@/features/teacher/grade-grid";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";

export const Route = createFileRoute("/docente/calificaciones")({
  head: () => ({
    meta: [
      { title: "Calificaciones — Lumen" },
      { name: "description", content: "Grilla editable de calificaciones por materia y período." },
      { property: "og:title", content: "Calificaciones — Lumen" },
      { property: "og:description", content: "Cargá y ajustá notas como en una planilla." },
    ],
  }),
  component: Calificaciones,
});

function Calificaciones() {
  const { session } = useRouteContext({ from: "/docente/calificaciones" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const periods = useAcademicPeriods(schoolId);

  // The user's explicit choice, or null to mean "use the default".
  // Deriving the effective value during render (instead of syncing it
  // into state from an effect) avoids cascading re-renders.
  const [pickedSubjectId, setPickedSubjectId] = useState<string | null>(null);
  const [pickedPeriodId, setPickedPeriodId] = useState<string | null>(null);

  const defaultSubjectId = myCourseSubjects.items[0]?.id ?? "";
  const defaultPeriodId = (periods.data?.find((p) => p.is_current) ?? periods.data?.[0])?.id ?? "";

  const courseSubjectId =
    pickedSubjectId && myCourseSubjects.items.some((cs) => cs.id === pickedSubjectId)
      ? pickedSubjectId
      : defaultSubjectId;
  const periodId =
    pickedPeriodId && (periods.data ?? []).some((p) => p.id === pickedPeriodId)
      ? pickedPeriodId
      : defaultPeriodId;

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

  const selected = myCourseSubjects.items.find((cs) => cs.id === courseSubjectId) ?? null;
  const selectedPeriod = periods.data?.find((p) => p.id === periodId) ?? null;

  return (
    <>
      <PageHeader
        title="Calificaciones"
        subtitle={
          selected
            ? `${selected.subject_name} · ${selected.course_name}${selectedPeriod ? ` · ${selectedPeriod.name}` : ""}`
            : "Seleccioná una materia"
        }
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <Select
            aria-label="Materia"
            value={courseSubjectId}
            onChange={setPickedSubjectId}
            disabled={myCourseSubjects.isLoading || myCourseSubjects.items.length === 0}
            placeholder="Elegí una materia"
            emptyLabel="Sin materias"
            options={myCourseSubjects.items.map((item) => ({
              value: item.id,
              label: `${item.subject_name} · ${item.course_name}`,
              hint: `${item.enrolled_students} estudiantes`,
            }))}
            className="w-full max-w-[280px]"
          />

          <Select
            aria-label="Período"
            value={periodId}
            onChange={setPickedPeriodId}
            disabled={periods.isLoading || (periods.data ?? []).length === 0}
            placeholder="Elegí un período"
            emptyLabel="Sin períodos"
            options={(periods.data ?? []).map((period) => ({
              value: period.id,
              label: period.is_current ? `${period.name} (actual)` : period.name,
            }))}
            className="w-full max-w-[240px]"
          />

          <div className="ml-auto flex items-center gap-2.5">
            {selectedPeriod ? <Chip tone="info">{selectedPeriod.name}</Chip> : null}
          </div>
        </Toolbar>

        {myCourseSubjects.isLoading ? (
          <p className="px-[18px] py-6 text-sm text-muted-foreground">Cargando tus materias...</p>
        ) : myCourseSubjects.items.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No tenés materias asignadas"
            description="El administrador debe asignarte a un curso y materia antes de poder cargar notas."
          />
        ) : !selected || !periodId ? (
          <EmptyState
            icon={ClipboardList}
            title="Elegí una materia y un período"
            description="La grilla se abre con la materia y el período que elegís arriba."
          />
        ) : (
          <GradeGrid
            schoolId={schoolId}
            courseSubjectId={selected.id}
            courseId={selected.course_id}
            courseName={selected.course_name}
            periodId={periodId}
            periodName={selectedPeriod?.name ?? "Periodo"}
          />
        )}
      </SectionCard>
    </>
  );
}
