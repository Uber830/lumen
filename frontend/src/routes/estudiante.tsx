import { createFileRoute, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { homeFor, requireSession } from "@/lib/auth/guards";
import { deriveRole } from "@/lib/navigation/derive-role";

export const Route = createFileRoute("/estudiante")({
  beforeLoad: async () => {
    const session = await requireSession();
    const isStudent = session.memberships.some((m) => m.role === "student");
    if (!isStudent) {
      // The route is not for this user: they go to their own home.
      throw redirect({ to: homeFor(session) });
    }
    return { session };
  },
  component: EstudianteLayout,
});

function EstudianteLayout() {
  const { session } = Route.useRouteContext();
  const role = deriveRole(session);
  if (!role) return null;
  return <AppShell session={session} role={role} schoolName={null} />;
}
