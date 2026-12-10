// The LLMs module of the teacher: the tasks, the evaluations and the grades of
// their courses, in one place. The old addresses point here.

import { createFileRoute, useNavigate, useRouteContext, useSearch } from "@tanstack/react-router";

import { ModulePage } from "@/features/modules/module-page";
import { Evaluaciones } from "@/features/teacher/views/teacher-evaluations";
import { Calificaciones } from "@/features/teacher/views/teacher-grades";
import { Tareas } from "@/features/teacher/views/teacher-tasks";
import { moduleBySlug } from "@/lib/navigation/modules";

export const Route = createFileRoute("/docente/llms")({
  validateSearch: (search: Record<string, unknown>): { seccion?: string } => ({
    seccion: typeof search.seccion === "string" ? search.seccion : undefined,
  }),
  head: () => ({
    meta: [
      { title: "LLMs — Lumen" },
      {
        name: "description",
        content: "Las tareas, las evaluaciones y las calificaciones de tus cursos.",
      },
      { property: "og:title", content: "LLMs — Lumen" },
      { property: "og:description", content: "El trabajo de tus cursos, en un solo módulo." },
    ],
  }),
  component: Llms,
});

function Llms() {
  const { session } = useRouteContext({ from: "/docente/llms" });
  const { seccion } = useSearch({ from: "/docente/llms" });
  const navigate = useNavigate({ from: "/docente/llms" });

  const module = moduleBySlug("docente", "llms");
  if (!module) return null;

  const current = module.sections.find((item) => item.key === seccion) ?? module.sections[0];
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  return (
    <>
      <ModulePage
        module={module}
        section={current.key}
        onSection={(key) => void navigate({ to: "/docente/llms", search: { seccion: key } })}
      >
        {current.key === "tareas" && <Tareas schoolId={schoolId} teacherId={teacherId} />}
        {current.key === "evaluaciones" && (
          <Evaluaciones schoolId={schoolId} teacherId={teacherId} />
        )}
        {current.key === "calificaciones" && (
          <Calificaciones schoolId={schoolId} teacherId={teacherId} />
        )}
      </ModulePage>
    </>
  );
}
