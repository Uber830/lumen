import { useRouteContext } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { useState } from "react";

import { Button, PageHeader } from "@/components/ui-kit";
import { type PickedAttachment } from "@/features/admin/support-attachments";
import {
  useAddSupportMessage,
  useOpenSupportCase,
  useSchoolSupportCase,
  useSchoolSupportCases,
  type SupportCaseSummary,
} from "@/lib/school/support";

import { CaseDrawer } from "./case-drawer";
import { NewRequestDialog } from "./new-request-dialog";
import { ReplyDialog } from "./reply-dialog";
import { RequestsCard } from "./requests-card";

/** The category, written the way a person says it. */
const CATEGORY_LABELS: Record<string, string> = {
  problema_tecnico: "Problema técnico",
  solicitud_material: "Solicitud de material",
  duda_acceso: "Duda de acceso",
  otro: "Otro",
};

/** The state of a case: the platform team is the one that resolves it. */
function statusLabel(status: string): string {
  if (status === "abierto") return "Abierto";
  if (status === "en_espera") return "En espera";
  if (status === "resuelto") return "Resuelto";
  return status;
}

function statusTone(status: string): "info" | "warn" | "ok" {
  if (status === "abierto") return "info";
  if (status === "en_espera") return "warn";
  return "ok";
}

/** How many requests the list shows at once. */
const PER_PAGE = 10;

/** The date, the way the panel writes them: 14/11/2026. */
function shortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
}

export function SoportePage() {
  const { session } = useRouteContext({ from: "/admin" });

  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const cases = useSchoolSupportCases({ page, per_page: PER_PAGE, q: query.trim() });
  const openCase = useOpenSupportCase();
  const addMessage = useAddSupportMessage();

  const [selected, setSelected] = useState<SupportCaseSummary | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>("problema_tecnico");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<PickedAttachment[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [replyOpen, setReplyOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [replyAttachments, setReplyAttachments] = useState<PickedAttachment[]>([]);

  const detail = useSchoolSupportCase(selected?.id ?? null);

  // The frontend does not decide what the rank may do: it receives the
  // list from the API.
  const canWrite = session.permissions.includes("support.write");

  // The search runs in the server: it looks for the title or the code of
  // the request, over every case of the school and not only over the
  // ones of the page.
  const filtered = cases.data?.items ?? [];

  async function onOpenCase() {
    if (!title.trim() || !body.trim()) {
      setFormError("Escribe el asunto y el mensaje de la solicitud.");
      return;
    }
    setFormError(null);
    try {
      await openCase.mutateAsync({
        title: title.trim(),
        category,
        body: body.trim(),
        attachment_ids: attachments.map((attachment) => attachment.id),
      });
      setTitle("");
      setBody("");
      setAttachments([]);
      setCategory("problema_tecnico");
      setFormOpen(false);
    } catch {
      // The error is shown under the form, in Spanish.
    }
  }

  async function onReply() {
    if (!selected || !reply.trim()) return;
    try {
      await addMessage.mutateAsync({
        caseId: selected.id,
        body: reply.trim(),
        attachment_ids: replyAttachments.map((attachment) => attachment.id),
      });
      setReply("");
      setReplyAttachments([]);
    } catch {
      // The error is shown under the form, in Spanish.
    }
  }

  return (
    <>
      <PageHeader
        title="Soporte"
        subtitle="Envía una solicitud al equipo de Lumen y sigue aquí la respuesta."
        actions={
          <Button
            icon={Send}
            onClick={() => {
              if (!canWrite) return;
              setFormOpen((open) => !open);
            }}
            aria-disabled={!canWrite}
            aria-describedby={canWrite ? undefined : "soporte-write-reason"}
            title={
              canWrite
                ? "Abrir una solicitud al equipo de Lumen"
                : "Esta acción la hace el administrador principal del colegio."
            }
          >
            Enviar solicitud
          </Button>
        }
      />

      {!canWrite && (
        <p id="soporte-write-reason" className="sr-only">
          Abrir una solicitud al equipo de Lumen lo hace el administrador principal del colegio.
        </p>
      )}

      <NewRequestDialog
        formOpen={formOpen}
        setFormOpen={setFormOpen}
        setFormError={setFormError}
        title={title}
        setTitle={setTitle}
        category={category}
        setCategory={setCategory}
        body={body}
        setBody={setBody}
        attachments={attachments}
        setAttachments={setAttachments}
        formError={formError}
        openCase={openCase}
        onOpenCase={onOpenCase}
      />

      <ReplyDialog
        replyOpen={replyOpen}
        setReplyOpen={setReplyOpen}
        selected={selected}
        reply={reply}
        setReply={setReply}
        replyAttachments={replyAttachments}
        setReplyAttachments={setReplyAttachments}
        addMessage={addMessage}
        onReply={onReply}
      />

      <RequestsCard
        cases={cases}
        query={query}
        setQuery={setQuery}
        setPage={setPage}
        filtered={filtered}
        setSelected={setSelected}
        canWrite={canWrite}
        setFormOpen={setFormOpen}
        PER_PAGE={PER_PAGE}
        CATEGORY_LABELS={CATEGORY_LABELS}
        statusLabel={statusLabel}
        statusTone={statusTone}
        shortDate={shortDate}
      />

      <CaseDrawer
        selected={selected}
        setSelected={setSelected}
        detail={detail}
        canWrite={canWrite}
        setReplyOpen={setReplyOpen}
        CATEGORY_LABELS={CATEGORY_LABELS}
        statusLabel={statusLabel}
        statusTone={statusTone}
        shortDate={shortDate}
      />
    </>
  );
}
