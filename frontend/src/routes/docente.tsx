import { createFileRoute, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { homeFor, requireSession } from "@/lib/auth/guards";
import { deriveRole } from "@/lib/navigation/derive-role";

export const Route = createFileRoute("/docente")({
  beforeLoad: async () => {
    const session = await requireSession();
    const isTeacher = session.memberships.some((m) => m.role === "teacher");
    if (!isTeacher) {
      throw redirect({ to: homeFor(session) });
    }
    return { session };
  },
  component: DocenteLayout,
});

function DocenteLayout() {
  const { session } = Route.useRouteContext();
  const role = deriveRole(session);
  if (!role) return null;
  return <AppShell session={session} role={role} schoolName={null} />;
}
