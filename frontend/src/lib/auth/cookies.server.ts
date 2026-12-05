// The session cookie, on the server.
// Reads the access token from the incoming request. Server-only: the `.server.ts` suffix keeps
// it out of the browser bundle, and the server functions import it inside their handlers so
// it is tree-shaken out of the client.

import { getCookie } from "@tanstack/react-start/server";

/** The cookie the backend sets the access token in. */
const ACCESS_COOKIE = "lumen_access";
/** The access token of the incoming request, if the user is signed in. Returns null outside a
 *  request context (during the build, or in a background job). */
export function readAccessToken(): string | null {
  try {
    return getCookie(ACCESS_COOKIE) ?? null;
  } catch {
    return null;
  }
}
