import type { SessionInfo } from "@/lib/api/types";
import type { SessionContext } from "@/lib/auth/functions";

/** The panel of a role: the platform team, the school, the teacher or the student. */
function panelFor(platformRole: string | null, roles: ReadonlySet<string>): string {
  if (platformRole === "platform_admin") return "/super";
  if (roles.has("school_admin")) return "/admin";
  if (roles.has("teacher")) return "/docente";
  if (roles.has("student")) return "/estudiante";
  return "/";
}

export function destinationForSession(session: SessionInfo): string {
  return panelFor(session.platform_role, new Set<string>(session.memberships.map((m) => m.role)));
}

/** The same panel, from the session the server functions return: the shape there is camelCase. */
export function destinationForContext(session: SessionContext): string {
  return panelFor(session.platformRole, new Set<string>(session.memberships.map((m) => m.role)));
}

/** The `next` parameter, if it is a route of this site: an absolute URL would turn the login into
 *  an open redirect that steals the typed credentials. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/")) return null;
  if (next.startsWith("//")) return null;
  if (next.includes("\\")) return null;
  return next;
}

/** A format check, so an obvious typo does not reach the API: lower-case letters, digits, dots,
 * hyphens and underscores. The check lives in the auth module: the login and the forms of the
 * school share it. */
export { isValidUsername } from "@/lib/auth/username";
