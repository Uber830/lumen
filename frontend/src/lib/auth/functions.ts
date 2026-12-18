// The session lives in an httpOnly cookie the backend sets: these functions read it from the
// request and forward it as an `Authorization: Bearer` header, so the page's JavaScript never
// sees the token. Signing in and out happen in `lib/auth/browser.ts`.

import { createServerFn } from "@tanstack/react-start";

import { apiAs } from "@/lib/api/client";
import type { SessionInfo } from "@/lib/api/types";
import { readAccessToken } from "@/lib/auth/cookies.server";
import type { SchoolBranding } from "@/lib/school/types";

/** The signed-in state, in the shape the components use. The API returns snake_case and the
 * components have always used camelCase: the conversion happens here, once. */
export type SessionContext = {
  user: {
    id: string;
    /** The text the person signs in with. */
    username: string | null;
  };
  profile: {
    id: string;
    full_name: string;
    given_name: string | null;
    family_name: string | null;
    phone: string | null;
    locale: string;
    avatar_url: string | null;
  } | null;
  memberships: {
    id: string;
    school_id: string;
    role: "school_admin" | "teacher" | "student";
    is_primary: boolean;
    joined_at: string;
    /** True when the membership is a help session of the platform team
     * inside the school: it is not part of the team of the school. */
    platform_session?: boolean;
    /** When the temporary membership ends by itself. */
    expires_at?: string | null;
  }[];
  platformRole: "platform_admin" | null;
  primarySchoolId: string | null;
  currentPeriod: string | null;
  /** The permissions of the caller in the school. The frontend does not decide what the rank may do:
   * it disables the action that is not on the list, with the reason. */
  permissions: string[];
  /** The branding of the primary school. It comes with the session so the server already knows the
   * colour and the logo when it renders: no repaint a second later. */
  school: SchoolBranding | null;
};

function toSessionContext(session: SessionInfo): SessionContext {
  return {
    user: session.user,
    profile: session.profile,
    memberships: session.memberships,
    platformRole: session.platform_role,
    primarySchoolId: session.primary_school_id,
    currentPeriod: session.current_period ?? null,
    permissions: session.permissions ?? [],
    school: session.school ?? null,
  };
}

/** The signed-in session, or null. Called on every page load to rebuild the signed-in state: the
 * profile, the memberships and the platform role. */
export const getCurrentSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<SessionContext | null> => {
    const token = readAccessToken();
    if (!token) return null;

    try {
      const session = await apiAs.get<SessionInfo>("/v1/auth/me", token);
      return toSessionContext(session);
    } catch {
      // The token expired or was revoked. The browser refreshes on the next request; here we simply
      // report "not signed in".
      return null;
    }
  },
);
/** Update the personal data of the signed-in user. Accepts any subset of { full_name, family_name,
 * phone, username } and writes only what was provided; a username already in use surfaces as a 409. */
export const updateProfile = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input !== "object" || input === null) {
      throw new Error("payload must be an object");
    }
    const obj = input as {
      full_name?: unknown;
      family_name?: unknown;
      phone?: unknown;
      username?: unknown;
    };
    const out: {
      full_name?: string | null;
      family_name?: string | null;
      phone?: string | null;
      username?: string;
    } = {};

    for (const key of ["full_name", "family_name", "phone"] as const) {
      const v = obj[key];
      if (v !== undefined) {
        if (v !== null && typeof v !== "string") {
          throw new Error(`${key} must be a string or null`);
        }
        const trimmed = typeof v === "string" ? v.trim() : null;
        out[key] = trimmed && trimmed.length > 0 ? trimmed : null;
      }
    }
    if (obj.username !== undefined) {
      if (typeof obj.username !== "string" || obj.username.trim().length === 0) {
        throw new Error("username must be a non-empty string");
      }
      out.username = obj.username.trim().toLowerCase();
    }
    return out;
  })
  .handler(
    async ({
      data,
    }): Promise<{
      full_name: string | null;
      family_name: string | null;
      phone: string | null;
      username: string | null;
    }> => {
      const token = readAccessToken();
      if (!token) {
        throw new Error("No hay sesion activa.");
      }

      const updated = await apiAs.patch<SessionInfo>("/v1/auth/me", token, data);
      return {
        full_name: updated.profile?.full_name ?? null,
        family_name: updated.profile?.family_name ?? null,
        phone: updated.profile?.phone ?? null,
        username: updated.user?.username ?? null,
      };
    },
  );
