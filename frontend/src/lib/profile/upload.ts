// The image goes to the backend as multipart: the browser never writes a file by
// itself, the API validates the upload and decides where it goes.

import { apiBaseUrl } from "@/lib/api/client";

const MAX_BYTES = 5 * 1024 * 1024; // mirrors the bucket's file_size_limit.
const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);

export class AvatarUploadError extends Error {
  readonly kind: "validation" | "network";
  constructor(kind: "validation" | "network", message: string) {
    super(message);
    this.kind = kind;
  }
}

type UploadAvatarResult = {
  avatarUrl: string;
};

/** The file is validated client-side for quick feedback, then posted to the backend,
 * which performs the actual write and returns the updated session. */
export async function uploadAvatar(
  _userId: string,
  file: File,
  _oldAvatarUrl?: string | null,
): Promise<UploadAvatarResult> {
  if (!ALLOWED_MIME.has(file.type)) {
    throw new AvatarUploadError("validation", "Tipo de archivo no soportado. Usa PNG, JPG o WEBP.");
  }
  if (file.size > MAX_BYTES) {
    throw new AvatarUploadError("validation", "La imagen supera el limite de 5 MB.");
  }

  const form = new FormData();
  form.append("file", file, file.name);

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/v1/auth/me/avatar`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
  } catch (err) {
    throw new AvatarUploadError(
      "network",
      `No se pudo subir la imagen: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!response.ok) {
    let message = `No se pudo subir la imagen (${response.status}).`;
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (typeof body.detail === "string") message = body.detail;
    } catch {
      // Non-JSON error body; keep the generic message.
    }
    throw new AvatarUploadError("network", message);
  }

  const session = (await response.json()) as { profile?: { avatar_url?: string | null } };
  const avatarUrl = session.profile?.avatar_url ?? "";
  return { avatarUrl };
}
