import { createFileRoute, useRouteContext } from "@tanstack/react-router";

import { Tareas } from "@/features/teacher/views/teacher-tasks";

export const Route = createFileRoute("/docente/tareas/")({
  head: () => ({
    meta: [
      { title: "Tareas — Lumen" },
      {
        name: "description",
        content: "Las tareas que creás para tus cursos, con las entregas que esperan por nota.",
      },
      { property: "og:title", content: "Tareas — Lumen" },
      {
        property: "og:description",
        content:
          "Publicá una tarea, seguí las entregas y calificá lo que tus estudiantes entregaron.",
      },
    ],
  }),
  component: TareasDelDocente,
});

// The screen lives outside the route and receives the session as properties, so it can also
// live inside a module. The route is the one that reads the session.
function TareasDelDocente() {
  const { session } = useRouteContext({ from: "/docente/tareas/" });

  return <Tareas schoolId={session.primarySchoolId} teacherId={session.user.id} />;
}
