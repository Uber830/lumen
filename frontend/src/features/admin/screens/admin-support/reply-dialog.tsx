import { type Dispatch, type SetStateAction } from "react";

import { Dialog } from "@/components/dialog";
import { type PickedAttachment } from "@/features/admin/support-attachments";
import { CaseMessageForm } from "@/features/support/case-message-form";
import { type SupportCaseSummary } from "@/lib/school/support";
import type { AddSupportMessageResult } from "@/lib/school/support";

type ReplyDialogProps = {
  replyOpen: boolean;
  setReplyOpen: Dispatch<SetStateAction<boolean>>;
  selected: SupportCaseSummary | null;
  reply: string;
  setReply: Dispatch<SetStateAction<string>>;
  replyAttachments: PickedAttachment[];
  setReplyAttachments: Dispatch<SetStateAction<PickedAttachment[]>>;
  addMessage: AddSupportMessageResult;
  onReply: () => Promise<void>;
};

export function ReplyDialog({
  replyOpen,
  setReplyOpen,
  selected,
  reply,
  setReply,
  replyAttachments,
  setReplyAttachments,
  addMessage,
  onReply,
}: ReplyDialogProps) {
  return (
    <>
      {/* The answer of the school: the same form the platform writes
          with, so both sides of the thread look the same. */}
      <Dialog open={replyOpen} onOpenChange={setReplyOpen}>
        <CaseMessageForm
          title="Agregar información"
          description={
            selected
              ? `${selected.code} · ${selected.title}`
              : "Cuéntale al equipo de Lumen qué más necesita saber."
          }
          recipients={["Equipo de Lumen"]}
          message={reply}
          onMessageChange={setReply}
          messagePlaceholder="Escribe aquí lo que el equipo de Lumen necesita saber."
          messageHint="Queda registrado en el historial del caso."
          attachments={replyAttachments}
          onAttachmentsChange={setReplyAttachments}
          problem={addMessage.error?.message ?? null}
          submitLabel="Enviar"
          pending={addMessage.isPending}
          onSubmit={() => void onReply()}
          onCancel={() => setReplyOpen(false)}
          cancelLabel="Cancelar"
        />
      </Dialog>
    </>
  );
}
