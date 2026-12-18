import { Link, Outlet } from "@tanstack/react-router";
import { LifeBuoy, Menu, PanelLeftClose, PanelLeftOpen, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";

import { NotificationBell } from "@/components/notifications/notification-bell";
import { Button } from "@/components/ui-kit";
import { signOut } from "@/lib/auth/browser";
import type { SessionContext } from "@/lib/auth/functions";
import { useEntitlement } from "@/lib/billing/hooks";
import { useEventStream } from "@/lib/events/event-stream";
import type { AppShellRole } from "@/lib/navigation";
import { useCloseAdminSession, usePlatformMetrics } from "@/lib/platform/hooks";
import { useSchool } from "@/lib/school/hooks";
import { useSchoolOverview } from "@/lib/school/overview";
import { useOpenSupportCaseCount } from "@/lib/school/support";
import { applyPrimaryColor, primaryColorStyle } from "@/lib/school/theme";
import { useCollapsedSidebar } from "@/lib/sidebar";
import { cn } from "@/lib/utils";

import { Brand, NavGroups, RoleNote } from "./rail";
import type { BadgeCounts } from "./rail";
import { UserMenu } from "./user-menu";

type SchoolPlan = "Basico" | "Estandar" | "Premium" | "Sin plan";

export function AppShell({
  session,
  role,
  schoolName,
}: {
  session: SessionContext;
  role: AppShellRole;
  schoolName: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // The shape of the rail: expanded or collapsed. It is a personal
  // preference that lives in the browser, so every panel of the app
  // starts with the rail the way the person left it.
  const [collapsed, setCollapsed] = useCollapsedSidebar();

  const entitlement = useEntitlement(session.primarySchoolId);
  const school = useSchool(session.primarySchoolId);
  // The stream of events of the user: the badge of the bell and the
  // chat panel are told when there is something new, so neither of
  // them polls.
  useEventStream(true);
  // The counter of the rail: how much material the school has
  // available. The dashboard reads the same query, so the panel asks
  // for it once.
  const overview = useSchoolOverview(role === "admin" ? session.primarySchoolId : null);
  // The counter of the support: the cases of the school that are still
  // open. The query is off for the roles that do not have the channel.
  const openCases = useOpenSupportCaseCount(role === "admin");
  // The size of the network, for the rail of the platform role.
  const metrics = usePlatformMetrics(role === "super");
  // The help session: while it lasts, the person of the platform team is
  // working inside a school.
  const helpSession = session.memberships.find((membership) => membership.platform_session) ?? null;
  const closeSession = useCloseAdminSession();

  // The school's branding comes with the session, so the server already
  // knows it when it renders the page. The live query (useSchool) keeps
  // it fresh after the admin saves a change.
  const sessionBrand = session.school;
  const primaryColor = school.data?.primary_color ?? sessionBrand?.primary_color ?? null;
  // The shield of the school, the same one the administrator uploads in
  // Personalización. It travels with the session, so the rail wears it
  // from the first frame.
  const schoolLogo = school.data?.logo_url ?? sessionBrand?.logo_url ?? null;

  // Paint the theme with the school's colour. The rules are rendered
  // with the page (so the first frame is already in the school's
  // colour, with no flash of the default theme) and re-applied whenever
  // the colour changes, e.g. after the admin saves it in Personalización.
  const themeStyle = primaryColorStyle(primaryColor);
  useEffect(() => {
    applyPrimaryColor(primaryColor);
    return () => applyPrimaryColor(null);
  }, [primaryColor]);

  // The brand name: the school's display name, then its legal name,
  // then the prop passed by the route, then the Lumen fallback.
  const resolvedSchoolName =
    school.data?.display_name ||
    school.data?.name ||
    sessionBrand?.display_name ||
    sessionBrand?.name ||
    schoolName;

  // The plan comes from the entitlement snapshot: it is the label the
  // platform shows for the school.
  const plan: SchoolPlan = ((): SchoolPlan => {
    if (!entitlement.data) return "Sin plan";
    const status = entitlement.data.status;
    if (status !== "active" && status !== "trial") return "Sin plan";
    const code = entitlement.data.plan_code.toLowerCase();
    if (code === "basico") return "Basico";
    if (code === "estandar") return "Estandar";
    if (code === "premium") return "Premium";
    return "Sin plan";
  })();

  const icfesEnabled = Boolean(
    entitlement.data &&
    (entitlement.data.status === "active" || entitlement.data.status === "trial") &&
    entitlement.data.includes_icfes,
  );

  const displayName = session.profile?.full_name ?? session.user.username ?? "Usuario";
  const caption = (() => {
    if (role === "super") return "Equipo Lumen";
    if (role === "admin") return "Administrador";
    if (role === "docente") return "Docente";
    return "Estudiante";
  })();

  /** The help is done: the person leaves the school and goes back to the console. */
  async function onLeaveSchool() {
    if (!helpSession) return;
    try {
      await closeSession.mutateAsync(helpSession.id);
    } finally {
      // The session of the person changed: the page is loaded again so
      // the shell paints the scope it really has.
      window.location.assign("/super");
    }
  }

  async function onSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      window.location.assign("/login");
    } catch {
      setSigningOut(false);
    }
  }

  // The counters of the rail. Every figure comes from the API: the
  // panel never shows a number that is written by hand.
  const badges: BadgeCounts = {
    material: overview.data?.material.available ?? null,
    support: openCases.data ?? null,
    schools: metrics.data?.schools ?? null,
    materials: metrics.data?.materials ?? null,
  };

  // The bar above the page says where the user is and how big the
  // network is.
  const context = (() => {
    if (role === "super") {
      const schools = metrics.data?.schools;
      const materials = metrics.data?.materials;
      return {
        title: "Panel de plataforma",
        detail:
          schools !== undefined && materials !== undefined
            ? `${schools} colegios · ${materials} recursos en la biblioteca`
            : "Cargando la red…",
      };
    }
    return {
      title: resolvedSchoolName ?? "Colegio",
      detail: session.currentPeriod ?? `Plan ${plan}`,
    };
  })();

  return (
    <div className="lumen-panel idx-site min-h-screen w-full bg-background">
      {/* The school's colour, painted with the page: the first frame is
          already in the school's colour, so there is no flash of the
          default theme while the browser catches up. */}
      {themeStyle && <style dangerouslySetInnerHTML={{ __html: themeStyle }} />}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar",
          "min-[900px]:flex",
          collapsed ? "w-[68px]" : "w-[270px] max-[1179px]:w-[68px]",
        )}
      >
        <Brand
          role={role}
          schoolName={resolvedSchoolName}
          schoolLogo={schoolLogo}
          collapsed={collapsed}
        />
        <div className="flex-1 overflow-y-auto px-3 pb-[18px] pt-1.5">
          {session.platformRole === "platform_admin" && (
            <Link
              to="/super"
              title="Consola de plataforma"
              className="mb-[18px] flex w-full items-center gap-[11px] rounded-idx border border-border px-[10px] py-[9px] text-[13.5px] text-sidebar-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ShieldCheck className="size-[17px] shrink-0" strokeWidth={1.9} aria-hidden />
              <span className="truncate">Consola de plataforma</span>
            </Link>
          )}
          <NavGroups
            role={role}
            icfesEnabled={icfesEnabled}
            badges={badges}
            collapsed={collapsed}
          />
        </div>
        <RoleNote role={role} collapsed={collapsed} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 max-[899px]:block hidden">
          <button
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[270px] flex-col bg-sidebar">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <Brand
                role={role}
                schoolName={resolvedSchoolName}
                schoolLogo={schoolLogo}
                collapsed={false}
              />
              <button
                aria-label="Cerrar menú"
                className="mt-[18px] grid size-9 shrink-0 place-items-center rounded-lg hover:bg-sidebar-accent"
                onClick={() => setOpen(false)}
              >
                <X className="size-5" strokeWidth={1.9} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-[18px] pt-1.5">
              {session.platformRole === "platform_admin" && (
                <Link
                  to="/super"
                  title="Consola de plataforma"
                  onClick={() => setOpen(false)}
                  className="mb-[18px] flex w-full items-center gap-[11px] rounded-idx border border-border px-[10px] py-[9px] text-[13.5px] text-sidebar-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ShieldCheck className="size-[17px] shrink-0" strokeWidth={1.9} aria-hidden />
                  <span className="truncate">Consola de plataforma</span>
                </Link>
              )}
              <NavGroups
                role={role}
                icfesEnabled={icfesEnabled}
                badges={badges}
                collapsed={false}
                onNavigate={() => setOpen(false)}
              />
            </div>
            <RoleNote role={role} collapsed={false} />
          </div>
        </div>
      )}

      <div
        className={cn(
          collapsed ? "min-[900px]:pl-[68px]" : "min-[900px]:pl-[270px] max-[1179px]:pl-[68px]",
        )}
      >
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <button
            aria-label="Abrir menú"
            className="grid size-9 shrink-0 place-items-center rounded-idx border border-border bg-card text-muted-foreground hover:text-foreground min-[900px]:hidden"
            onClick={() => setOpen(true)}
          >
            <Menu className="size-[18px]" strokeWidth={1.9} />
          </button>

          {/* The rail folds away from here: the choice is remembered in
              the browser, so it is the same in every panel of the app. */}
          <button
            type="button"
            aria-label={collapsed ? "Expandir la barra lateral" : "Contraer la barra lateral"}
            title={collapsed ? "Expandir la barra lateral" : "Contraer la barra lateral"}
            aria-pressed={collapsed}
            className="hidden size-9 shrink-0 place-items-center rounded-idx border border-border bg-card text-muted-foreground transition-colors hover:text-foreground min-[900px]:grid"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-[18px]" strokeWidth={1.9} />
            ) : (
              <PanelLeftClose className="size-[18px]" strokeWidth={1.9} />
            )}
          </button>

          {/* The bar shows the context of the session, not a search: the
              search of the panel lives inside each table. */}
          <div className="flex min-w-0 items-center gap-2.5 text-[13px] text-muted-foreground">
            <span className="truncate text-[14px] font-semibold text-foreground">
              {context.title}
            </span>
            <span className="size-[5px] shrink-0 rounded-full bg-muted-foreground/60" aria-hidden />
            <span className="truncate">{context.detail}</span>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2.5">
            <NotificationBell userId={session.user.id} />
            <UserMenu
              session={session}
              role={role}
              displayName={displayName}
              caption={caption}
              signingOut={signingOut}
              onSignOut={onSignOut}
            />
          </div>
        </header>

        {/* The help: the person of the platform team is inside a school,
            and the panel has to say it while it lasts. */}
        {helpSession && (
          <div className="flex flex-wrap items-center gap-2.5 border-b border-warning/40 bg-warning-soft px-4 py-2.5 sm:px-6">
            <LifeBuoy className="size-4 shrink-0 text-warning" strokeWidth={1.9} aria-hidden />
            <p className="min-w-0 text-[12.5px] text-warning">
              Ayudas a <strong>{resolvedSchoolName ?? "un colegio"}</strong>: entraste como su
              administrador y la sesión termina sola a las{" "}
              {helpSession.expires_at
                ? new Date(helpSession.expires_at).toLocaleTimeString("es-CO", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
              . Después de esto, lo hace su propio administrador.
            </p>
            <Button
              variant="outline"
              size="xs"
              onClick={() => void onLeaveSchool()}
              disabled={closeSession.isPending}
              className="ml-auto"
            >
              {closeSession.isPending ? "Saliendo..." : "Salir del colegio"}
            </Button>
          </div>
        )}

        <main className="relative z-10 mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
