import { describe, expect, it } from "vite-plus/test";

import {
  destinationForContext,
  destinationForSession,
  safeNext,
} from "@/features/site/destination";
import type { SessionInfo } from "@/lib/api/types";
import type { SessionContext } from "@/lib/auth/functions";

const session = (overrides: Partial<SessionInfo> = {}): SessionInfo => ({
  user: { id: "1", username: "ana.colegio" },
  profile: null,
  memberships: [],
  platform_role: null,
  primary_school_id: null,
  school: null,
  permissions: [],
  current_period: null,
  ...overrides,
});

describe("destinationForSession", () => {
  it("sends each role to its own panel", () => {
    expect(destinationForSession(session({ platform_role: "platform_admin" }))).toBe("/super");
    expect(
      destinationForSession(
        session({
          memberships: [
            {
              id: "m",
              school_id: "s",
              role: "school_admin",
              admin_role: "principal",
              is_primary: true,
              joined_at: "",
            },
          ],
        }),
      ),
    ).toBe("/admin");
    expect(
      destinationForSession(
        session({
          memberships: [
            {
              id: "m",
              school_id: "s",
              role: "teacher",
              admin_role: null,
              is_primary: true,
              joined_at: "",
            },
          ],
        }),
      ),
    ).toBe("/docente");
    expect(
      destinationForSession(
        session({
          memberships: [
            {
              id: "m",
              school_id: "s",
              role: "student",
              admin_role: null,
              is_primary: true,
              joined_at: "",
            },
          ],
        }),
      ),
    ).toBe("/estudiante");
  });
});

describe("destinationForContext", () => {
  const context = (overrides: Partial<SessionContext> = {}): SessionContext => ({
    user: { id: "1", username: "ana.colegio" },
    profile: null,
    memberships: [],
    platformRole: null,
    primarySchoolId: null,
    currentPeriod: null,
    permissions: [],
    school: null,
    ...overrides,
  });

  const membership = (role: "school_admin" | "teacher" | "student") => ({
    id: "m",
    school_id: "s",
    role,
    is_primary: true,
    joined_at: "",
  });

  it("sends the session of the server to the same panel", () => {
    // The session the server functions return has another shape (camelCase): the
    // panel must be the same one the sign-in sends to.
    expect(destinationForContext(context({ platformRole: "platform_admin" }))).toBe("/super");
    expect(destinationForContext(context({ memberships: [membership("school_admin")] }))).toBe(
      "/admin",
    );
    expect(destinationForContext(context({ memberships: [membership("teacher")] }))).toBe(
      "/docente",
    );
    expect(destinationForContext(context({ memberships: [membership("student")] }))).toBe(
      "/estudiante",
    );
    expect(destinationForContext(context())).toBe("/");
  });
});

describe("safeNext", () => {
  it("keeps the internal routes", () => {
    expect(safeNext("/docente/materia")).toBe("/docente/materia");
  });

  it("refuses anything that leaves the site", () => {
    expect(safeNext("https://evil.example/login")).toBeNull();
    expect(safeNext("//evil.example/login")).toBeNull();
    expect(safeNext("\\\\evil.example")).toBeNull();
    expect(safeNext(null)).toBeNull();
    expect(safeNext(undefined)).toBeNull();
  });
});
