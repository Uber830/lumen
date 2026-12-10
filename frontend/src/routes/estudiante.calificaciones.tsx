// The grades moved into the LLMs module. The old address still works: it lands on
// the module, on the grades.

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/estudiante/calificaciones")({
  beforeLoad: () => {
    throw redirect({ to: "/estudiante/llms", search: { seccion: "calificaciones" } });
  },
  component: () => null,
});
