// =============================================================================
// The types of the menu.
// -----------------------------------------------------------------------------
// The menu is a list of groups, so the reader sees the areas of the work
// and not a flat list of screens.
//
// The menu of each role lives in its own file: the roles are built in
// parallel and a file per role keeps them from colliding in the merge.
// =============================================================================

import type { LucideIcon } from "lucide-react";

export type AppShellRole = "super" | "admin" | "docente" | "estudiante";

export type NavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  /**
   * Where the counter of the entry comes from.
   *
   * The figure is never written by hand: it is read from the API.
   */
  badgeSource?: "material" | "support" | "schools" | "materials";
  /**
   * The entry only shows up when the school has the ICFES entitlement.
   */
  icfes?: boolean;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};
