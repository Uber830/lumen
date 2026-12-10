import { createFileRoute, useRouteContext } from "@tanstack/react-router";

import { Evaluaciones } from "@/features/teacher/views/teacher-evaluations";

export const Route = createFileRoute("/docente/evaluaciones/")({
  head: () => ({
    meta: [
      { title: "Evaluaciones — Lumen" },
      {
        name: "description",
        content:
          "Las evaluaciones que creás para tus cursos, con las entregas que esperan por nota.",
      },
      { property: "og:title", content: "Evaluaciones — Lumen" },
      {
        property: "og:description",
        content:
          "Evaluaciones con preguntas, respuesta correcta y puntos, respondidas dentro de la app.",
      },
    ],
  }),
  component: EvaluacionesDelDocente,
});

// The screen lives outside the route and receives the session as properties, so it can also
// live inside a module. The route is the one that reads the session.
function EvaluacionesDelDocente() {
  const { session } = useRouteContext({ from: "/docente/evaluaciones/" });

  return <Evaluaciones schoolId={session.primarySchoolId} teacherId={session.user.id} />;
}
