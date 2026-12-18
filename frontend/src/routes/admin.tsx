import { createFileRoute, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { homeFor, requireSession } from "@/lib/auth/guards";

export const Route = createFileRoute("/admin")({
  beforeLoad: async () => {
    const session = await requireSession();
    const isSchoolAdmin = session.memberships.some((m) => m.role === "school_admin");
    if (!isSchoolAdmin) {
      throw redirect({ to: homeFor(session) });
    }
    return { session };
  },
  component: AdminLayout,
});

function AdminLayout() {
  const { session } = Route.useRouteContext();
  // The panel of the school wears the rail of the school: the person of
  // the platform team that is helping inside it works here, with the
  // links of the administrator.
  return <AppShell session={session} role="admin" schoolName={null} />;
}
