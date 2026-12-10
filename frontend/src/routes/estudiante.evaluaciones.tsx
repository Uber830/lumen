// The screen lives in its own module, so the router can split it.

import { createFileRoute, useNavigate, useRouteContext, useSearch } from "@tanstack/react-router";

import { Evaluaciones } from "@/features/student/screens/student-evaluations";

export const Route = createFileRoute("/estudiante/evaluaciones")({
  head: () => ({
    meta: [
      { title: "Evaluaciones — Lumen" },
      {
        name: "description",
        content: "Evaluaciones pendientes y resueltas, con interfaz de examen y temporizador.",
      },
      { property: "og:title", content: "Evaluaciones — Lumen" },
      {
        property: "og:description",
        content: "Rendí tus exámenes online desde cualquier dispositivo.",
      },
    ],
  }),
  // "Mis materias" sends the student here with the subject already chosen.
  validateSearch: (search: Record<string, unknown>): { materia?: string } => ({
    materia: typeof search.materia === "string" ? search.materia : undefined,
  }),
  component: EvaluacionesDelEstudiante,
});

// The screen lives outside the route and receives the session as properties, so it can also
// live inside a module. The route is the one that reads the session and keeps the subject in
// the address.
function EvaluacionesDelEstudiante() {
  const { session } = useRouteContext({ from: "/estudiante/evaluaciones" });
  const navigate = useNavigate({ from: "/estudiante/evaluaciones" });
  const { materia } = useSearch({ from: "/estudiante/evaluaciones" });

  return (
    <Evaluaciones
      schoolId={session.primarySchoolId}
      studentId={session.user.id}
      materia={materia}
      onMateria={(value) => {
        void navigate({
          to: "/estudiante/evaluaciones",
          search: value ? { materia: value } : {},
        });
      }}
    />
  );
}
