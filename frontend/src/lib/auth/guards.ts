import { redirect } from "@tanstack/react-router";

import { getCurrentSession, type SessionContext } from "@/lib/auth/functions";

/**
 * The signed-in state, or a redirect to the login.
 */
export async function requireSession(): Promise<SessionContext> {
  const session = await getCurrentSession();
  if (!session) {
    throw redirect({ to: "/login" });
  }
  return session;
}

/** The user's home by role; another role's route redirects there instead of showing an error. */
export function homeFor(
  session: SessionContext,
): "/" | "/super" | "/admin" | "/docente" | "/estudiante" {
  if (session.platformRole === "platform_admin") return "/super";

  const primary = session.memberships.find((m) => m.is_primary) ?? session.memberships[0];
  switch (primary?.role) {
    case "school_admin":
      return "/admin";
    case "teacher":
      return "/docente";
    case "student":
      return "/estudiante";
    default:
      return "/";
  }
}
