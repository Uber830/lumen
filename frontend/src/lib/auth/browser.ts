// These calls must run in the browser: the API sets the session cookies, and the browser is where
// they have to land for the server to read them during SSR. Tokens stay in httpOnly cookies,
// never in JavaScript, so an XSS cannot steal them.

import { api, ApiError } from "@/lib/api/client";
import type { AuthResponse, SessionInfo } from "@/lib/api/types";

type PinResponse = {
  /** The PIN of the account, in clear. */
  pin: string;
};

type SignInInput = {
  /** The text that says who the person is. */
  username: string;
  /** The six digits of the school they enter. */
  code: string;
  /** Their personal secret. */
  pin: string;
  /** Keep the session in this browser. It does not make the refresh token last longer: the browser
   * just does not forget it when it closes. */
  remember_me?: boolean;
};

/** Sign in. On success the API has set the session cookies, and the returned session is what the
 * app renders with. */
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
 * best-effort: if it fails, the cookies are cleared anyway. */
export async function signOut(): Promise<void> {
  try {
    await api.post("/v1/auth/logout", { refresh_token: "" });
  } catch {
    // The session was already over.
  }
}

/** Issue a new PIN for the signed-in person. The plain PIN travels only in this answer: the
 * database keeps the hash, and the previous PIN stops working at once. */
export async function issueMyPin(): Promise<string> {
  try {
    const response = await api.post<PinResponse>("/v1/auth/me/pin", {});
    return response.pin;
  } catch (error) {
    throw new Error(authErrorMessage(error, "No se pudo emitir un PIN nuevo."), {
      cause: error,
    });
  }
}

function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "El usuario, el codigo o el PIN no coinciden.";
    if (error.status === 409) return "Ya existe una cuenta con ese usuario.";
    if (error.status === 429) {
      return "Demasiados intentos. Espera unos minutos antes de volver a intentar.";
    }
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
