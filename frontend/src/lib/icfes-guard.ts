import { redirect } from "@tanstack/react-router";

import { getIcfesAccess } from "@/lib/icfes.functions";

/** Server guard: asks the plan, blocks the module unless the school is on Estándar or Premium. */
export async function requireIcfesAccess() {
  const access = await getIcfesAccess();
  if (!access.allowed) {
    throw redirect({ to: "/icfes-bloqueado" });
  }
  return access;
}
