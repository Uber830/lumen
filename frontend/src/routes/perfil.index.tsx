import { createFileRoute, useRouteContext, useRouter } from "@tanstack/react-router";
import { Check, Copy, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { PageHeader, SectionCard } from "@/components/ui-kit";
import { ProfileNav } from "@/features/profile/profile-nav";
import { issueMyPin } from "@/lib/auth/browser";
import { getCurrentSession, updateProfile } from "@/lib/auth/functions";
import { AvatarUploadError, uploadAvatar } from "@/lib/profile/upload";
import { fileUrl } from "@/lib/storage/files";

export const Route = createFileRoute("/perfil/")({
  head: () => ({
    meta: [
      { title: "Mi perfil — Lumen" },
      {
        name: "description",
        content: "Editá tus datos personales, contacto y preferencias de notificaciones.",
      },
      { property: "og:title", content: "Mi perfil — Lumen" },
      {
        property: "og:description",
        content: "Datos personales y preferencias de la cuenta en Lumen.",
      },
    ],
  }),
  component: Perfil,
});

function Field({
  label,
  value,
  onChange,
  htmlFor,
  type = "text",
  readOnly = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange?: (next: string) => void;
  htmlFor?: string;
  type?: "text" | "tel";
  readOnly?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={htmlFor}
        type={type}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        readOnly={readOnly}
        placeholder={placeholder}
        className="mt-1.5 w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring read-only:bg-muted read-only:text-muted-foreground"
      />
    </div>
  );
}

/** The PIN, as a copyable box. It is shown once: the person writes it on the card it carries. */
function PinBox({ pin }: { pin: string }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(pin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // The clipboard can fail when the document is not focused: the PIN can still be selected by
      // hand.
    }
  }

  return (
    <div className="flex items-center gap-2">
      <p className="min-w-0 flex-1 truncate rounded-lg bg-muted px-3.5 py-2.5 font-mono text-sm">
        {pin}
      </p>
      <button
        type="button"
        onClick={onCopy}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {copied ? (
          <>
            <Check className="size-3.5" strokeWidth={2} aria-hidden />
            Copiado
          </>
        ) : (
          <>
            <Copy className="size-3.5" strokeWidth={1.75} aria-hidden />
            Copiar
          </>
        )}
      </button>
    </div>
  );
}

/** The PIN of the signed-in person. It is issued on demand and it is shown once: the previous one
 * stops working at the same moment. */
function PinCard() {
  const [pin, setPin] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onIssue() {
    setPending(true);
    setError(null);
    try {
      setPin(await issueMyPin());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo emitir un PIN nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {pin ? (
        <>
          <p className="text-sm text-muted-foreground">
            Anotá el PIN: se muestra una sola vez y el anterior deja de funcionar.
          </p>
          <PinBox pin={pin} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          El PIN es tu clave personal: se escribe junto con tu usuario y el código del colegio. Si
          lo perdés, emite uno nuevo.
        </p>
      )}
      <button
        type="button"
        onClick={onIssue}
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Emitiendo..." : pin ? "Emitir otro PIN" : "Emitir un PIN nuevo"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function AvatarField({
  userId,
  avatarUrl,
  displayName,
  onUploaded,
}: {
  userId: string;
  avatarUrl: string | null;
  displayName: string;
  onUploaded: (newUrl: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(fileUrl(avatarUrl));
  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "?";

  async function onPick(file: File) {
    setErrorMsg(null);
    setUploading(true);
    try {
      const result = await uploadAvatar(userId, file, localUrl);
      // The API answers with the path of the file; the browser needs the address the API serves it
      // under.
      setLocalUrl(fileUrl(result.avatarUrl));
      onUploaded(result.avatarUrl);
    } catch (err) {
      if (err instanceof AvatarUploadError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : "No se pudo subir la imagen.");
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative">
        {localUrl ? (
          <img
            src={localUrl}
            alt={`Foto de perfil de ${displayName}`}
            className="size-24 shrink-0 rounded-idx object-cover ring-1 ring-border"
          />
        ) : (
          <div className="grid size-24 shrink-0 place-items-center rounded-idx bg-muted text-2xl font-semibold text-muted-foreground">
            {initials}
          </div>
        )}
        {uploading && (
          <span className="absolute inset-0 grid place-items-center rounded-idx bg-background/70">
            <Loader2 className="size-5 animate-spin" aria-hidden />
          </span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onPick(file);
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Upload className="size-4" aria-hidden />
          {uploading ? "Subiendo..." : "Cambiar la foto"}
        </button>
        {errorMsg && (
          <p role="alert" className="basis-full text-sm text-destructive">
            {errorMsg}
          </p>
        )}
      </div>
    </div>
  );
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

function saveErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : "";
  // The backend answers with a 409 when the username is already in use; show it in Spanish.
  if (/already exists/i.test(raw) || /ya existe/i.test(raw)) {
    return "Ese usuario ya está en uso por otra cuenta.";
  }
  return raw || "No se pudieron guardar los cambios.";
}

function Perfil() {
  // The session is already loaded by the parent /perfil route's beforeLoad. Pull it through the
  // router context to know the user id and the current avatar URL without an extra round-trip.
  const { session } = useRouteContext({ from: "/perfil" });
  const router = useRouter();

  // Form state — controlled inputs, initialised once from the route context snapshot, never from
  // refreshSession(): an upload or save must not clobber edits in flight. After onSave the snapshot
  // feeds the avatar and the title; the form writes the typed values itself.
  const [fullName, setFullName] = useState<string>(() => session?.profile?.full_name ?? "");
  const [familyName, setFamilyName] = useState<string>(() => session?.profile?.family_name ?? "");
  const [username, setUsername] = useState<string>(() => session?.user.username ?? "");
  const [phone, setPhone] = useState<string>(() => session?.profile?.phone ?? "");
  const [serverSnapshot, setServerSnapshot] = useState(session?.profile ?? null);
  const [serverUsername, setServerUsername] = useState<string>(() => session?.user.username ?? "");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  // Compute the display name once the data is loaded. The schema stores the full name in
  // profiles.full_name; given_name and family_name were never populated by the signup form, so we
  // use full_name as the source of truth and fall back to the username.
  const displayName = serverSnapshot?.full_name || session?.user.username || "Usuario";

  // Re-fetch the session after a successful avatar upload so every consumer (this page, the
  // app-shell header) sees the new URL without us having to thread state through TanStack Router.
  async function refreshSession() {
    const next = await getCurrentSession();
    setServerSnapshot(next?.profile ?? null);
    setServerUsername(next?.user.username ?? "");
    // Re-run the parent route's beforeLoad so the app-shell header (which reads the avatar/name from
    // the route context, not from this page's state) reflects the change without a manual nav.
    await router.invalidate();
  }

  async function onSave() {
    if (saveStatus === "saving") return;
    setSaveStatus("saving");
    setSaveError(null);
    try {
      const patch: {
        full_name?: string;
        family_name?: string | null;
        phone?: string;
        username?: string;
      } = {};
      const currentName = serverSnapshot?.full_name ?? "";
      const currentFamily = serverSnapshot?.family_name ?? "";
      const currentPhone = serverSnapshot?.phone ?? "";
      if (fullName.trim() !== currentName.trim()) patch.full_name = fullName.trim();
      if (familyName.trim() !== currentFamily.trim()) patch.family_name = familyName.trim() || null;
      if (phone.trim() !== currentPhone.trim()) patch.phone = phone.trim();
      if (username.trim().toLowerCase() !== serverUsername.trim().toLowerCase()) {
        patch.username = username.trim().toLowerCase();
      }

      if (Object.keys(patch).length === 0) {
        setSaveStatus("saved");
        window.setTimeout(() => setSaveStatus((s) => (s === "saved" ? "idle" : s)), 2000);
        return;
      }

      const result = await updateProfile({ data: patch });
      setFullName(result.full_name ?? "");
      setFamilyName(result.family_name ?? "");
      setPhone(result.phone ?? "");
      setUsername(result.username ?? "");
      // Re-pull the whole snapshot so any server-side defaults (updated_at, etc.) flow into the page
      // state.
      await refreshSession();
      setSaveStatus("saved");
      window.setTimeout(() => setSaveStatus((s) => (s === "saved" ? "idle" : s)), 2000);
    } catch (err) {
      console.error("[perfil] save failed:", err);
      setSaveError(saveErrorMessage(err));
      setSaveStatus("error");
    }
  }

  return (
    <>
      <PageHeader title="Mi perfil" subtitle="Datos visibles para tu comunidad educativa" />
      <ProfileNav active="perfil" />

      <div className="space-y-4">
        <SectionCard title="Datos personales">
          {session?.user.id ? (
            <AvatarField
              userId={session.user.id}
              avatarUrl={serverSnapshot?.avatar_url ?? null}
              displayName={displayName}
              onUploaded={refreshSession}
            />
          ) : null}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Nombre" htmlFor="profile-name" value={fullName} onChange={setFullName} />
            <Field
              label="Apellido"
              htmlFor="profile-lastname"
              value={familyName}
              onChange={setFamilyName}
              placeholder="Sin especificar"
            />
            <Field
              label="Usuario"
              htmlFor="profile-username"
              value={username}
              onChange={(next) => setUsername(next.toLowerCase())}
              placeholder="nombre.apellido"
            />
            <Field
              label="Teléfono"
              htmlFor="profile-phone"
              type="tel"
              value={phone}
              onChange={setPhone}
            />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            El usuario es con el que entras: minúsculas, números, punto, guion y guion bajo.
          </p>
        </SectionCard>

        <SectionCard
          title="Seguridad"
          description="El PIN es tu clave personal dentro del colegio."
        >
          <PinCard />
        </SectionCard>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        {saveError && (
          <p role="alert" className="grow text-sm text-destructive">
            {saveError}
          </p>
        )}
        {saveStatus === "saved" && <p className="grow text-sm text-success">Cambios guardados.</p>}
        {saveStatus === "saving" && (
          <p className="grow text-sm text-muted-foreground">Guardando...</p>
        )}
        <button
          type="button"
          onClick={onSave}
          disabled={saveStatus === "saving"}
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saveStatus === "saving" ? (
            <>
              <Loader2 className="mr-2 inline-block size-4 animate-spin" aria-hidden />
              Guardando...
            </>
          ) : (
            "Guardar cambios"
          )}
        </button>
      </div>
    </>
  );
}
