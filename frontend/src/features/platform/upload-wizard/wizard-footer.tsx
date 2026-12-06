import { type Dispatch, type SetStateAction } from "react";

import { DialogFooter } from "@/components/dialog";
import { useCreateMaterial } from "@/lib/platform/hooks";

export function WizardFooter({
  onClose,
  step,
  setStep,
  canContinue,
  canPublish,
  create,
  publish,
}: {
  onClose: () => void;
  step: number;
  setStep: Dispatch<SetStateAction<number>>;
  canContinue: string | boolean;
  canPublish: boolean;
  create: ReturnType<typeof useCreateMaterial>;
  publish: () => Promise<void>;
}) {
  return (
    <DialogFooter className="gap-2 sm:justify-between">
      <button
        type="button"
        onClick={onClose}
        className="rounded-lg px-3.5 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
      >
        Cancelar
      </button>
      <div className="flex gap-2">
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep((value) => value - 1)}
            className="rounded-lg border border-border px-3.5 py-2 text-sm font-semibold hover:bg-muted"
          >
            Atrás
          </button>
        )}
        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((value) => value + 1)}
            disabled={!canContinue}
            className="rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Continuar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void publish()}
            disabled={!canPublish || create.isPending}
            className="rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {create.isPending ? "Publicando…" : "Publicar en el catálogo"}
          </button>
        )}
      </div>
    </DialogFooter>
  );
}
