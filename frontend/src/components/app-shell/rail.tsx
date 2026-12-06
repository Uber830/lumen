import { Link, useRouterState } from "@tanstack/react-router";
import { Info } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { NAV, ROLE_LABEL, ROLE_NOTE, isCurrentPath, type AppShellRole } from "@/lib/navigation";
import type { NavItem } from "@/lib/navigation";
import { fileUrl } from "@/lib/storage/files";
import { cn } from "@/lib/utils";

/** Where a counter of the rail comes from. */
export type BadgeCounts = Partial<Record<NonNullable<NavItem["badgeSource"]>, number | null>>;

/** Rail: labels 1180+, icons 900-1180, drawer <900; collapsed = icons always (lib/sidebar.ts). */
function iconOnly(collapsed: boolean): string {
  return collapsed ? "hidden" : "max-[1179px]:hidden";
}

function iconOnlyItem(collapsed: boolean): string {
  return collapsed ? "justify-center px-0" : "max-[1179px]:justify-center max-[1179px]:px-0";
}

export function Brand({
  role,
  schoolName,
  schoolLogo,
  collapsed,
}: {
  role: AppShellRole;
  schoolName: string | null;
  schoolLogo: string | null;
  collapsed: boolean;
}) {
  // The mark of the platform is the logo of Lumen. The roles of a school
  // wear the shield of their school instead: it is the identity of the
  // institution, and the administrator configures it in Personalización.
  const shield = role !== "super" ? fileUrl(schoolLogo) : null;
  const mark = shield ? (
    <img
      src={shield}
      alt=""
      className="size-[34px] shrink-0 rounded-idx object-cover"
      width={34}
      height={34}
    />
  ) : (
    <BrandLogo className="size-[34px]" />
  );

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-[11px] px-[18px] pb-3.5 pt-[18px]",
        collapsed && "justify-center px-0",
      )}
    >
      {mark}
      <div className={cn("min-w-0", collapsed && "hidden")}>
        <p className="truncate text-[15.5px] font-bold leading-tight tracking-[-0.01em]">Lumen</p>
        <p
          className={cn(
            "truncate text-[11.5px] leading-tight text-muted-foreground",
            iconOnly(collapsed),
          )}
        >
          {role === "super" ? "Panel de plataforma" : (schoolName ?? "Colegio")}
        </p>
      </div>
    </div>
  );
}

/** The rail of each role, grouped by theme; "Mi perfil" is not here, it lives in the user menu. */
export function NavGroups({
  role,
  icfesEnabled,
  badges,
  collapsed,
  onNavigate,
}: {
  role: AppShellRole;
  icfesEnabled: boolean;
  badges: BadgeCounts;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const groups = NAV[role];

  return (
    <nav className="flex flex-col">
      {groups.map((group) => {
        const items = group.items.filter((item) => !item.icfes || icfesEnabled);
        if (items.length === 0) return null;
        return (
          <div key={group.label} className="mb-[18px]">
            <p
              className={cn(
                "px-[10px] pb-2 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-muted-foreground",
                iconOnly(collapsed),
              )}
            >
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = isCurrentPath(pathname, item.to);
                // The counter only shows up where there is a real queue
                // of work: the material the school has, the cases that
                // are still open and the size of the network.
                const count = item.badgeSource ? (badges[item.badgeSource] ?? null) : null;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={onNavigate}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex w-full items-center gap-[11px] rounded-idx border border-transparent px-[10px] py-[9px] text-left text-[13.5px] transition-colors",
                        iconOnlyItem(collapsed),
                        active
                          ? "border-sidebar-border bg-sidebar-accent font-medium text-sidebar-active-foreground"
                          : "text-sidebar-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <item.icon
                        className={cn(
                          "size-[17px] shrink-0 opacity-85",
                          active && "text-sidebar-active-foreground opacity-100",
                        )}
                        strokeWidth={1.9}
                        aria-hidden
                      />
                      <span className={cn("truncate", iconOnly(collapsed))}>{item.label}</span>
                      {count !== null && count > 0 && (
                        <span
                          className={cn(
                            "ml-auto rounded-idx bg-primary-soft px-[7px] py-px font-mono text-[11px] font-semibold text-primary",
                            iconOnly(collapsed),
                          )}
                        >
                          {count}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/** The foot of the rail: what the role of the session can do. */
export function RoleNote({ role, collapsed }: { role: AppShellRole; collapsed: boolean }) {
  return (
    <div className={cn("border-t border-sidebar-border", collapsed ? "p-2" : "p-3")}>
      <div
        className={cn(
          "flex items-start gap-2.5 rounded-xl border border-sidebar-border bg-card p-3 text-[12px] text-muted-foreground",
          collapsed && "justify-center p-2",
        )}
      >
        <Info className="mt-0.5 size-[15px] shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
        <p className={cn("min-w-0 leading-snug", iconOnly(collapsed))}>
          <span className="font-semibold text-sidebar-foreground">{ROLE_LABEL[role]}</span>
          <br />
          {ROLE_NOTE[role]}
        </p>
      </div>
    </div>
  );
}
