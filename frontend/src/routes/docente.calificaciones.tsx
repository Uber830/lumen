// The grades moved into the LLMs module. The old address still works: it lands on
// the module, on the grades.

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docente/calificaciones")({
  beforeLoad: () => {
    throw redirect({ to: "/docente/llms", search: { seccion: "calificaciones" } });
  },
  component: () => null,
});
