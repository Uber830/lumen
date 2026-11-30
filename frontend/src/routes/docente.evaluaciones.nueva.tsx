import { createFileRoute } from "@tanstack/react-router";

import { NuevaEvaluacion } from "@/features/teacher/views/teacher-new-evaluation";

export const Route = createFileRoute("/docente/evaluaciones/nueva")({
  head: () => ({
    meta: [
      { title: "Nueva evaluación — Lumen" },
      {
        name: "description",
        content: "El módulo de creación de una evaluación: los datos y las preguntas.",
      },
      { property: "og:title", content: "Nueva evaluación — Lumen" },
      {
        property: "og:description",
        content: "Escribí las preguntas y mirá cómo las va a leer el estudiante.",
      },
    ],
  }),
  component: NuevaEvaluacion,
});
