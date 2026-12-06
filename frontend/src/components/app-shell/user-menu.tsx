import { Link } from "@tanstack/react-router";
import { ChevronDown, LogOut, Monitor, Moon, Palette, Sun, UserSquare2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { SessionContext } from "@/lib/auth/functions";
import type { AppShellRole } from "@/lib/navigation";
import { fileUrl } from "@/lib/storage/files";
import { getStoredTheme, setTheme, subscribeTheme, type ThemePreference } from "@/lib/theme";

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

const THEME_CHOICES: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Oscuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Monitor },
];

/**
 * The menu of the user: the profile, the preferences and the way out.
 */
export function UserMenu({
  session,
  role,
  displayName,
  caption,
  signingOut,
  onSignOut,
}: {
  session: SessionContext;
  role: AppShellRole;
  displayName: string;
  caption: string;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const avatar = fileUrl(session.profile?.avatar_url);
  // The theme is a personal preference that lives in the browser: the
  // store is the source of truth, so the menu reads it directly.
  const theme = useSyncExternalStore(subscribeTheme, getStoredTheme, getStoredTheme);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-[9px] rounded-xl border border-border bg-card py-1 pl-1 pr-2 transition-colors hover:border-input"
        >
          {avatar ? (
            <img
              src={avatar}
              alt={`Foto de ${displayName}`}
              className="size-8 shrink-0 rounded-idx object-cover"
              loading="lazy"
              width={32}
              height={32}
            />
          ) : (
            <span className="grid size-8 shrink-0 place-items-center rounded-idx bg-primary text-[12px] font-bold text-white">
              {initials(displayName)}
            </span>
          )}
          <span className="hidden min-w-0 text-left leading-tight sm:block">
            <span className="block truncate text-[12.8px] font-semibold">{displayName}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{caption}</span>
          </span>
          <ChevronDown
            className="size-3.5 shrink-0 text-muted-foreground"
            strokeWidth={1.9}
            aria-hidden
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[232px]">
        <DropdownMenuLabel>Sesión</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/perfil">
            <UserSquare2 className="size-4" strokeWidth={1.9} aria-hidden />
            Mi perfil y seguridad
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Palette className="size-4" strokeWidth={1.9} aria-hidden />
            Tema
            <span className="ml-auto pl-4 text-xs text-muted-foreground">
              {THEME_CHOICES.find((choice) => choice.value === theme)?.label}
            </span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={theme}
              onValueChange={(value) => setTheme(value as ThemePreference)}
            >
              {THEME_CHOICES.map((choice) => (
                <DropdownMenuRadioItem key={choice.value} value={choice.value}>
                  <choice.icon className="size-4" strokeWidth={1.9} aria-hidden />
                  {choice.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event: Event) => {
            event.preventDefault();
            onSignOut();
          }}
          disabled={signingOut}
        >
          <LogOut className="size-4" strokeWidth={1.9} aria-hidden />
          {signingOut ? "Cerrando..." : "Cerrar sesión"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
