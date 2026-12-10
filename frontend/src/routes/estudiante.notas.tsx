import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/estudiante/notas")({
  // The grades live in the LLMs module now; the old address keeps working for the
  // links and bookmarks that point to it.
  beforeLoad: () => {
    throw redirect({ to: "/estudiante/llms", search: { seccion: "calificaciones" } });
  },
  component: () => null,
});
