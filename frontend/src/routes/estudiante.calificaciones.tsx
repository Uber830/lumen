// The screen lives in its own module, so the router can split it.

import { createFileRoute, useRouteContext } from "@tanstack/react-router";

import { Calificaciones } from "@/features/student/screens/student-grades";

export const Route = createFileRoute("/estudiante/calificaciones")({
  head: () => ({
    meta: [
      { title: "Calificaciones — Lumen" },
      {
        name: "description",
        content: "Tus notas por materia: de un periodo o de todo el año.",
      },
      { property: "og:title", content: "Calificaciones — Lumen" },
      {
        property: "og:description",
        content: "Promedios por materia y el trabajo que te calificaron.",
      },
    ],
  }),
  component: CalificacionesDelEstudiante,
});

// The screen lives outside the route and receives the session as properties, so it can also
// live inside a module. The route is the one that reads the session.
function CalificacionesDelEstudiante() {
  const { session } = useRouteContext({ from: "/estudiante/calificaciones" });

  return <Calificaciones schoolId={session.primarySchoolId} studentId={session.user.id} />;
}
