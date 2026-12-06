// The menu of each role lives in its own file.

import type { LucideIcon } from "lucide-react";

export type AppShellRole = "super" | "admin" | "docente" | "estudiante";

export type NavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Where the counter comes from: the figure is read from the API, never written by hand. */
  badgeSource?: "material" | "support" | "schools" | "materials";
  /** The entry only shows up when the school has the ICFES entitlement. */
  icfes?: boolean;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};
