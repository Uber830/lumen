import { createServerFn } from "@tanstack/react-start";

import { apiAs } from "@/lib/api/client";
import { readAccessToken } from "@/lib/auth/cookies.server";
import { getCurrentSession } from "@/lib/auth/functions";

/** ICFES access check: reads the caller's school entitlements row, the single source of truth. */
export const getIcfesAccess = createServerFn({ method: "GET" }).handler(async () => {
  const session = await getCurrentSession();
  if (!session) {
    return { allowed: false };
  }

  const token = readAccessToken();
  if (!token) {
    return { allowed: false };
  }

  const response = await apiAs.get<{
    subscription: unknown;
    entitlements: {
      plan_code: string;
      plan_name: string;
      status: string;
      includes_icfes: boolean;
    } | null;
  }>("/v1/subscriptions", token);

  const entitlement = response.entitlements;
  const allowed = Boolean(
    entitlement &&
    entitlement.includes_icfes &&
    (entitlement.status === "active" || entitlement.status === "trial"),
  );

  return { allowed };
});
