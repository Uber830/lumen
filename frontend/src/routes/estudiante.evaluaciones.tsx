// The evaluations moved into the LLMs module. The old address still works: it lands
// on the module, on the evaluations, keeping the subject that was chosen.

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/estudiante/evaluaciones")({
  validateSearch: (search: Record<string, unknown>): { materia?: string } => ({
    materia: typeof search.materia === "string" ? search.materia : undefined,
  }),
  beforeLoad: ({ search }) => {
    throw redirect({
      to: "/estudiante/llms",
      search: { seccion: "evaluaciones", materia: search.materia },
    });
  },
  component: () => null,
});
