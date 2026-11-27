// =============================================================================
// The route of the student.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { EstudianteBiblioteca } from "@/features/student/screens/student-library";

export const Route = createFileRoute("/estudiante/biblioteca")({
  head: () => ({
    meta: [
      { title: "Biblioteca — Lumen" },
      {
        name: "description",
        content: "Los recursos que publicó el equipo de Lumen, para leer y para jugar aquí mismo.",
      },
      { property: "og:title", content: "Biblioteca — Lumen" },
      {
        property: "og:description",
        content: "Recursos del equipo de Lumen disponibles para tu colegio.",
      },
    ],
  }),
  component: EstudianteBiblioteca,
});
