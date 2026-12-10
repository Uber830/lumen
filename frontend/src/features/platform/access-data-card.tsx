// The access data of a school: what its people need to sign in. The username and the PIN
// belong to the administrator of the school; the code belongs to the school and every member
// types it. The PIN is shown once: the team prints it on the card and hands it over in person.

import { Check, Copy, KeyRound } from "lucide-react";
import { useState } from "react";

import { Callout } from "@/components/ui-kit";

export type AccessData = {
  /** The text the administrator signs in with. */
  username: string;
  /** The PIN of the administrator. It is shown once. */
  pin: string;
  /** The digits every member of the school types. */
  accessCode: string;
};

/** A value with a button that copies it. The clipboard can be denied in an insecure context: the
 * value can still be selected by hand. */
export function CopyValue({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copiá el valor:", value);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copiar ${label}`}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-[11.5px] font-semibold transition-colors hover:bg-muted"
    >
      {copied ? (
        <>
          <Check className="size-3.5 text-success" strokeWidth={2} aria-hidden />
          Copiado
        </>
      ) : (
        <>
          <Copy className="size-3.5" strokeWidth={1.9} aria-hidden />
          Copiar
        </>
      )}
    </button>
  );
}

/** The card of access: the three credentials, ready to be printed on the card of the
 * administrator. */
export function AccessDataCard({ data }: { data: AccessData }) {
  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-start gap-2.5 border-b border-border px-[18px] py-[15px]">
          <KeyRound className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Datos de acceso</h3>
            <p className="mt-px text-[12.5px] text-muted-foreground">
              El administrador entra con estos tres datos: su usuario, su PIN y el código del
              colegio.
            </p>
          </div>
        </div>
        <ul className="flex flex-col">
          <AccessRow label="Usuario" value={data.username} />
          <AccessRow label="PIN" value={data.pin} />
          <AccessRow label="Código del colegio" value={data.accessCode} />
        </ul>
      </div>
      <Callout tone="warning" title="El PIN se muestra una sola vez">
        Anótalo en la tarjeta de acceso: si se pierde, hay que emitir otro desde la ficha del
        colegio. El código lo escriben todos los miembros.
      </Callout>
    </div>
  );
}

function AccessRow({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-center gap-4 border-b border-border px-[18px] py-3 last:border-b-0">
      <span className="min-w-0 flex-1">
        <span className="block text-[13.3px] font-medium text-foreground">{label}</span>
        <span className="mt-px block font-mono text-[13px] tracking-[0.1em] text-muted-foreground">
          {value}
        </span>
      </span>
      <CopyValue value={value} label={label} />
    </li>
  );
}
