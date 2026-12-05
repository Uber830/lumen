// Signing in and out, from the browser.
// These calls must run in the browser: the API sets the session cookies, and the browser is
// where they have to land for the server to read them during SSR. Tokens stay in httpOnly
// cookies, never in JavaScript, so an XSS cannot steal them.

import { api, ApiError } from "@/lib/api/client";
import type { AuthResponse, SessionInfo } from "@/lib/api/types";

type SignInInput = {
  email: string;
  password: string;
  /** Keep the session in this browser. It does not make the refresh token last longer: the
   *  browser just does not forget it when it closes. */
  remember_me?: boolean;
};

/** Sign in. On success the API has set the session cookies, and the returned session is what
 *  the app renders with. */
export async function signIn(input: SignInInput): Promise<SessionInfo> {
  try {
    const response = await api.post<AuthResponse>("/v1/auth/login", input);
    return response.session;
  } catch (error) {
    throw new Error(authErrorMessage(error, "No se pudo iniciar sesion."), {
      cause: error,
    });
  }
}

/** Sign out. The backend revokes the refresh token and clears the cookies. The call is
 *  best-effort: if it fails, the cookies are cleared anyway. */
export async function signOut(): Promise<void> {
  try {
    await api.post("/v1/auth/logout", { refresh_token: "" });
  } catch {
    // The session was already over.
  }
}

/** Activate an invited account, or reset a password: an admin creates a user with no password
 *  and hands them a link carrying this token, which sets the first password. */
export async function activateAccount(input: { token: string; password: string }): Promise<void> {
  try {
    await api.post("/v1/auth/reset-password", {
      token: input.token,
      password: input.password,
    });
  } catch (error) {
    throw new Error(authErrorMessage(error, "No se pudo activar la cuenta."), {
      cause: error,
    });
  }
}

/** Turn an API error into a message the user can act on. */
function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Correo o contrasena incorrectos.";
    if (error.status === 409) return "Ya existe una cuenta con ese correo.";
    if (error.status === 429) {
      return "Demasiados intentos. Espera unos minutos antes de volver a intentar.";
    }
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
