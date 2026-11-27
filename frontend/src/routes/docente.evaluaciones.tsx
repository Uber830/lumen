// =============================================================================
// The route of the teacher.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { Evaluaciones } from "@/features/teacher/screens/teacher-evaluations";

export const Route = createFileRoute("/docente/evaluaciones")({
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
  component: Evaluaciones,
});
