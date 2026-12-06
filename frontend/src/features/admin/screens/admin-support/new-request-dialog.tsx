import { type Dispatch, type SetStateAction } from "react";

import { Dialog } from "@/components/dialog";
import { Select } from "@/components/select-field";
import { type PickedAttachment } from "@/features/admin/support-attachments";
import { CaseMessageForm } from "@/features/support/case-message-form";
import { SUPPORT_CATEGORIES } from "@/lib/school/support";
import type { OpenSupportCaseResult } from "@/lib/school/support";

type NewRequestDialogProps = {
  formOpen: boolean;
  setFormOpen: Dispatch<SetStateAction<boolean>>;
  setFormError: Dispatch<SetStateAction<string | null>>;
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  category: string;
  setCategory: Dispatch<SetStateAction<string>>;
  body: string;
  setBody: Dispatch<SetStateAction<string>>;
  attachments: PickedAttachment[];
  setAttachments: Dispatch<SetStateAction<PickedAttachment[]>>;
  formError: string | null;
  openCase: OpenSupportCaseResult;
  onOpenCase: () => Promise<void>;
};

export function NewRequestDialog({
  formOpen,
  setFormOpen,
  setFormError,
  title,
  setTitle,
  category,
  setCategory,
  body,
  setBody,
  attachments,
  setAttachments,
  formError,
  openCase,
  onOpenCase,
}: NewRequestDialogProps) {
  return (
    <>
      {/* The form lives in a modal: the list of the requests does not
          move when the admin opens it. */}
      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setFormError(null);
        }}
      >
        <CaseMessageForm
          title="Nueva solicitud"
          description="Cuéntale al equipo de Lumen qué pasó. Puedes adjuntar una captura o un documento."
          recipients={["Equipo de Lumen"]}
          fields={
            <>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Asunto
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                  placeholder="El material de 7° no aparece en el curso"
                  className="mt-1.5 w-full rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
                />
              </label>

              <label className="block max-w-[320px]">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Categoría
                </span>
                <div className="mt-1.5">
                  <Select
                    value={category}
                    onChange={setCategory}
                    options={SUPPORT_CATEGORIES.map((option) => ({
                      value: option.id,
                      label: option.label,
                    }))}
                    placeholder="Elige la categoría"
                  />
                </div>
              </label>
            </>
          }
          message={body}
          onMessageChange={setBody}
          messagePlaceholder="Cuéntale qué pasó, con qué curso y qué material."
          messageHint="Queda registrado en el historial del caso."
          attachments={attachments}
          onAttachmentsChange={setAttachments}
          problem={formError ?? openCase.error?.message ?? null}
          submitLabel="Enviar solicitud"
          pending={openCase.isPending}
          onSubmit={() => void onOpenCase()}
          onCancel={() => setFormOpen(false)}
          cancelLabel="Cancelar"
        />
      </Dialog>
    </>
  );
}
