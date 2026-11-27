// =============================================================================
// The route of the teacher.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { Biblioteca } from "@/features/teacher/screens/teacher-library";

export const Route = createFileRoute("/docente/biblioteca")({
  head: () => ({
    meta: [
      { title: "Biblioteca — Lumen" },
      {
        name: "description",
        content: "Los recursos que publicó el equipo de Lumen y que el colegio tiene habilitados.",
      },
      { property: "og:title", content: "Biblioteca — Lumen" },
      {
        property: "og:description",
        content: "Los recursos de la biblioteca se leen dentro de la app, sin descargar.",
      },
    ],
  }),
  component: Biblioteca,
});
