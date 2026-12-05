import { describe, expect, it } from "vite-plus/test";

import { destinationForSession, safeNext } from "@/features/site/destination";
import type { SessionInfo } from "@/lib/api/types";

const session = (overrides: Partial<SessionInfo> = {}): SessionInfo => ({
  user: { id: "1", email: "ana@colegio.edu.co" },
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
