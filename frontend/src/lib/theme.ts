// Light / dark theme, per user.
// The preference is personal, so it lives in localStorage: "system" (the default, follows the
// OS), "light" or "dark". Applying it toggles the `.dark` class on `<html>`; THEME_INIT_SCRIPT
// runs the same logic in the `<head>` so the first paint is not the wrong theme.

export type ThemePreference = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "lumen-theme";

/** Read the stored preference, defaulting to "system". */
export function getStoredTheme(): ThemePreference {
  if (typeof localStorage === "undefined") return "system";
  const raw = localStorage.getItem(THEME_STORAGE_KEY);
  return raw === "light" || raw === "dark" || raw === "system" ? raw : "system";
}

/** The preference the server renders: it does not know the browser's. */
export function getServerTheme(): ThemePreference {
  return "system";
}

// The subscribers of the preference. The browser store is the source
// of truth for the UI, so the toggle reads it through
// `useSyncExternalStore` instead of copying it into a state.
const listeners = new Set<() => void>();

/** Subscribe to the preference changes. Returns the unsubscribe. */
export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyThemeChange(): void {
  for (const listener of listeners) listener();
}

/** Does the OS currently prefer dark? */
function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** The actual light/dark the preference resolves to right now. */
function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "system") return systemPrefersDark() ? "dark" : "light";
  return pref;
}

/** Toggle the `.dark` class on <html> to match the preference. */
export function applyTheme(pref: ThemePreference): void {
  if (typeof document === "undefined") return;
  const dark = resolveTheme(pref) === "dark";
  document.documentElement.classList.toggle("dark", dark);
}

/** Persist and apply a new preference. */
export function setTheme(pref: ThemePreference): void {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  }
  applyTheme(pref);
  notifyThemeChange();
}

// The script injected into <head> to set the theme before first paint.
// Kept dependency-free and defensive (wrapped in try/catch) because it
// runs inline, before the bundle loads.
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    var k = ${JSON.stringify(THEME_STORAGE_KEY)};
    var p = localStorage.getItem(k) || "system";
    var dark = p === "dark" || (p === "system" &&
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", !!dark);
  } catch (e) {}
})();
`;
