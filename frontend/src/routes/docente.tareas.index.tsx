// The tasks moved into the LLMs module. The old address still works: it lands on
// the module, on the tasks.

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/docente/tareas/")({
  beforeLoad: () => {
    throw redirect({ to: "/docente/llms", search: { seccion: "tareas" } });
  },
  component: () => null,
});
