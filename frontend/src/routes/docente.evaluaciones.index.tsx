// The evaluations moved into the LLMs module. The old address still works: it lands
// on the module, on the evaluations.

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docente/evaluaciones/")({
  beforeLoad: () => {
    throw redirect({ to: "/docente/llms", search: { seccion: "evaluaciones" } });
  },
  component: () => null,
});
