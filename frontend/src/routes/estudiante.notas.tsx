import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/estudiante/notas")({
  // The grades live in "Calificaciones" now. The old address keeps
  // working: the links and the bookmarks that point to it still land
  // on the right screen.
  beforeLoad: () => {
    throw redirect({ to: "/estudiante/calificaciones" });
  },
  // The screen is never drawn: the redirect happens first.
  component: () => null,
});
