import { useSyncExternalStore } from "react";

// Whether the browser has already taken over the page.
//
// The server does not know: it always answers "no". The browser answers "yes"
// once React has hydrated the page, and that is the moment a controlled field
// can take what the person writes without React wiping it (a controlled input
// is reset to the state of React when the hydration happens, and the state
// starts empty).
//
// The subscription does nothing: the value only changes once, when the
// hydration happens.
const subscribe = () => () => {};

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
