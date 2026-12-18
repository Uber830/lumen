import type { SessionContext } from "@/lib/auth/functions";

import type { AppShellRole } from "./types";

/** The role the shell shows for a session, or null when it has none. */
export function deriveRole(session: SessionContext): AppShellRole | null {
  if (session.platformRole === "platform_admin") return "super";
  const primary = session.memberships.find((m) => m.is_primary) ?? session.memberships[0];
  if (!primary) return null;
  switch (primary.role) {
    case "school_admin":
      return "admin";
    case "teacher":
      return "docente";
    case "student":
      return "estudiante";
    default:
      // A membership that is not one of the three roles does not open
      // a panel of its own.
      return null;
  }
}
