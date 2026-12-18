// When an admin creates a teacher, a student or an administrator, the API answers with the data
// of access of the new account: the username it signs in with and the PIN it types. The PIN
// travels only in that answer: the admin prints it on the card the person carries and hands it
// over in person. The teachers and the students pages share this card, so both show the same
// thing.

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { SectionCard } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

export type AccessCredential = {
  /** The text the person signs in with. */
  username: string;
  /** The PIN the person types. It is shown only once. */
  pin: string;
};

/** A button that copies a secret to the clipboard. When the clipboard is denied (an insecure
 * context, for example) it falls back to a prompt, so the admin can still copy it by hand. */
export function CopyButton({
  value,
  prompt,
  className,
}: {
  value: string;
  prompt: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(prompt, value);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted",
        className,
      )}
    >
      {copied ? (
        <>
          <Check className="size-3.5 text-success" /> Copiado
        </>
      ) : (
        <>
          <Copy className="size-3.5" /> Copiar
        </>
      )}
    </button>
  );
}

/** The PIN of a member, as a copyable box. The admin keeps it on screen while the card of the
 * person is printed. */
export function CopyablePin({ pin }: { pin: string }) {
  return (
    <div className="flex items-center gap-2">
      <p className="min-w-0 flex-1 truncate rounded-lg bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
        {pin}
      </p>
      <CopyButton value={pin} prompt="Copiá el PIN:" />
    </div>
  );
}

function AccessRow({ username, pin }: AccessCredential) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{username}</p>
        <p className="truncate font-mono text-xs text-muted-foreground">PIN · {pin}</p>
      </div>
      <CopyButton value={pin} prompt="Copiá el PIN:" />
    </li>
  );
}

/** The data of access of the accounts just created. The PIN is not kept: the next request gives a
 * new one and the previous stops working. */
export function AccessDataCard({
  credentials,
  roleLabel,
  onHide,
}: {
  credentials: AccessCredential[];
  roleLabel: string;
  onHide: () => void;
}) {
  if (credentials.length === 0) return null;

  return (
    <SectionCard
      title="Datos de acceso"
      description={`Entregá cada tarjeta a ${roleLabel} para que pueda entrar. El PIN se muestra una sola vez: si lo perdés, pedí uno nuevo desde la ficha de la persona.`}
      actions={
        <button
          type="button"
          onClick={onHide}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
        >
          Ocultar
        </button>
      }
      bodyClassName="p-0"
    >
      <ul className="divide-y divide-border">
        {credentials.map((credential) => (
          <AccessRow
            key={credential.username}
            username={credential.username}
            pin={credential.pin}
          />
        ))}
      </ul>
    </SectionCard>
  );
}
