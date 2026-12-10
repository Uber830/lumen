import type { SessionInfo } from "@/lib/api/types";

export function destinationForSession(session: SessionInfo): string {
  if (session.platform_role === "platform_admin") return "/super";
  const roles = new Set(session.memberships.map((m) => m.role));
  if (roles.has("school_admin")) return "/admin";
  if (roles.has("teacher")) return "/docente";
  if (roles.has("student")) return "/estudiante";
  return "/";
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
