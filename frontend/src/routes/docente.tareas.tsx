import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/docente/tareas")({
  component: TareasLayout,
});

function TareasLayout() {
  return <Outlet />;
}
