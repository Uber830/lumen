// The screen lives in its own module, so the router can split it.

import { createFileRoute } from "@tanstack/react-router";

import { EstudianteMaterias } from "@/features/student/screens/student-subjects";

export const Route = createFileRoute("/estudiante/materias")({
  head: () => ({
    meta: [
      { title: "Mis materias — Lumen" },
      {
        name: "description",
        content: "Tus materias, sus docentes y tus promedios del periodo.",
      },
      { property: "og:title", content: "Mis materias — Lumen" },
      {
        property: "og:description",
        content: "Materias, docentes, promedios y material de cada curso.",
      },
    ],
  }),
  component: EstudianteMaterias,
});
