// The screen lives in its own module, so the router can split it.

import { createFileRoute, useNavigate, useRouteContext, useSearch } from "@tanstack/react-router";

import { Tareas } from "@/features/student/screens/student-tasks";

export const Route = createFileRoute("/estudiante/tareas")({
  head: () => ({
    meta: [
      { title: "Tareas — Lumen" },
      {
        name: "description",
        content: "Los trabajos que te asignan tus docentes, y el estado de cada entrega.",
      },
      { property: "og:title", content: "Tareas — Lumen" },
      {
        property: "og:description",
        content: "Entrega tus trabajos y revisa lo que ya entregaste.",
      },
    ],
  }),
  // "Mis materias" sends the student here with the subject already chosen.
  validateSearch: (search: Record<string, unknown>): { materia?: string } => ({
    materia: typeof search.materia === "string" ? search.materia : undefined,
  }),
  component: TareasDelEstudiante,
});

// The screen lives outside the route and receives the session as properties, so it can also
// live inside a module. The route is the one that reads the session and keeps the subject in
// the address.
function TareasDelEstudiante() {
  const { session } = useRouteContext({ from: "/estudiante/tareas" });
  const navigate = useNavigate({ from: "/estudiante/tareas" });
  const { materia } = useSearch({ from: "/estudiante/tareas" });

  return (
    <Tareas
      schoolId={session.primarySchoolId}
      studentId={session.user.id}
      materia={materia}
      onMateria={(value) => {
        void navigate({
          to: "/estudiante/tareas",
          search: value ? { materia: value } : {},
        });
      }}
    />
  );
}
