// The state of the left rail: expanded or collapsed.
// The preference is personal, so it lives in localStorage and never touches the backend, like
// the theme. The desktop rail is 270 px expanded and 68 px as a strip of icons when collapsed;
// the shell reads this store, so every view shares the same shape.

import { useCallback, useEffect, useLayoutEffect, useState } from "react";

/**
 * The effect that runs before the paint in the browser and after it in
 * the server: the server has no browser to paint.
 */
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export const SIDEBAR_STORAGE_KEY = "lumen-sidebar-collapsed";

/** Is the rail collapsed? It is expanded by default. */
export function getCollapsedSidebar(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    // A browser that blocks the storage keeps the rail expanded.
    return false;
  }
}

// The subscribers of the preference.
const listeners = new Set<() => void>();

/** Subscribe to the changes of the rail. Returns the unsubscribe. */
export function subscribeSidebar(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifySidebarChange(): void {
  for (const listener of listeners) listener();
}

/** Persist the new shape of the rail. */
export function setCollapsedSidebar(collapsed: boolean): void {
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      // The rail still changes for this session, it is just not remembered.
    }
  }
  notifySidebarChange();
}

/** The shape of the rail, as the interface sees it. The server does not know the preference
 *  and always sends the rail expanded, and React does not patch attributes that do not match,
 *  so the stored value is read once the component is mounted. */
export function useCollapsedSidebar(): [boolean, (collapsed: boolean) => void] {
  const [collapsed, setCollapsed] = useState(false);

  useIsomorphicLayoutEffect(() => {
    setCollapsed(getCollapsedSidebar());
    return subscribeSidebar(() => setCollapsed(getCollapsedSidebar()));
  }, []);

  const change = useCallback((next: boolean) => {
    setCollapsedSidebar(next);
  }, []);

  return [collapsed, change];
}
