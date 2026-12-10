// The LLMs module of the student: the tasks, the evaluations and the grades of
// their subjects, in one place. The old addresses point here.

import { createFileRoute, useNavigate, useRouteContext, useSearch } from "@tanstack/react-router";

import { ModulePage } from "@/features/modules/module-page";
import { Evaluaciones } from "@/features/student/screens/student-evaluations";
import { Calificaciones } from "@/features/student/screens/student-grades";
import { Tareas } from "@/features/student/screens/student-tasks";
import { moduleBySlug } from "@/lib/navigation/modules";

export const Route = createFileRoute("/estudiante/llms")({
  validateSearch: (search: Record<string, unknown>): { seccion?: string; materia?: string } => ({
    seccion: typeof search.seccion === "string" ? search.seccion : undefined,
    materia: typeof search.materia === "string" ? search.materia : undefined,
  }),
  head: () => ({
    meta: [
      { title: "LLMs — Lumen" },
      {
        name: "description",
        content: "Tus tareas, tus evaluaciones y tus calificaciones, en un solo módulo.",
      },
      { property: "og:title", content: "LLMs — Lumen" },
      { property: "og:description", content: "El trabajo de tus materias, en un solo módulo." },
    ],
  }),
  component: Llms,
});

function Llms() {
  const { session } = useRouteContext({ from: "/estudiante/llms" });
  const { seccion, materia } = useSearch({ from: "/estudiante/llms" });
  const navigate = useNavigate({ from: "/estudiante/llms" });

  const module = moduleBySlug("estudiante", "llms");
  if (!module) return null;

  const current = module.sections.find((item) => item.key === seccion) ?? module.sections[0];
  const schoolId = session.primarySchoolId;
  const studentId = session.user.id;

  return (
    <>
      <ModulePage
        module={module}
        section={current.key}
        onSection={(key) =>
          void navigate({ to: "/estudiante/llms", search: { seccion: key, materia } })
        }
      >
        {current.key === "tareas" && (
          <Tareas
            schoolId={schoolId}
            studentId={studentId}
            materia={materia}
            onMateria={(next) =>
              void navigate({
                to: "/estudiante/llms",
                search: { seccion: current.key, materia: next },
              })
            }
          />
        )}
        {current.key === "evaluaciones" && (
          <Evaluaciones
            schoolId={schoolId}
            studentId={studentId}
            materia={materia}
            onMateria={(next) =>
              void navigate({
                to: "/estudiante/llms",
                search: { seccion: current.key, materia: next },
              })
            }
          />
        )}
        {current.key === "calificaciones" && (
          <Calificaciones schoolId={schoolId} studentId={studentId} />
        )}
      </ModulePage>
    </>
  );
}
