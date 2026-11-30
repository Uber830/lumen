import { Outlet, createFileRoute } from "@tanstack/react-router";

/**
 * The tasks of the teacher.
 *
 * It is a layout: the list is its index and the module of creation is
 * its child. The two live under the same roof, so the teacher goes from
 * one to the other without leaving the section.
 */
export const Route = createFileRoute("/docente/tareas")({
  component: TareasLayout,
});

function TareasLayout() {
  return <Outlet />;
}
