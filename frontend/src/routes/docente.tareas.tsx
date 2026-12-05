import { Outlet, createFileRoute } from "@tanstack/react-router";

/**
 * The tasks of the teacher: a layout with the list as index and creation as its child.
 */
export const Route = createFileRoute("/docente/tareas")({
  component: TareasLayout,
});

function TareasLayout() {
  return <Outlet />;
}
