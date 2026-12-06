// The dialog, the drawer and the dropdown are portalled into the panel itself, not into
// the body: outside `.lumen-panel` the type, radius and colours are the ones of the site.

/** The element of the panel, or nothing when there is no panel (the public site): the
 * portal then falls back to the `body`. */
export function panelContainer(): HTMLElement | undefined {
  if (typeof document === "undefined") return undefined;
  return document.querySelector<HTMLElement>(".lumen-panel") ?? undefined;
}
