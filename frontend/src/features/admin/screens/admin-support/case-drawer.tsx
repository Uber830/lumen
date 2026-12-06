import { Paperclip, Send, X } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";

import { Button, Chip } from "@/components/ui-kit";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { type SupportCaseSummary } from "@/lib/school/support";
import type { SchoolSupportCaseResult } from "@/lib/school/support";
import { fileNameFromPath, fileUrl } from "@/lib/storage/files";

type CaseDrawerProps = {
  selected: SupportCaseSummary | null;
  setSelected: Dispatch<SetStateAction<SupportCaseSummary | null>>;
  detail: SchoolSupportCaseResult;
  canWrite: boolean;
  setReplyOpen: Dispatch<SetStateAction<boolean>>;
  CATEGORY_LABELS: Record<string, string>;
  statusLabel: (status: string) => string;
  statusTone: (status: string) => "info" | "warn" | "ok";
  shortDate: (value: string) => string;
};

export function CaseDrawer({
  selected,
  setSelected,
  detail,
  canWrite,
  setReplyOpen,
  CATEGORY_LABELS,
  statusLabel,
  statusTone,
  shortDate,
}: CaseDrawerProps) {
  return (
    <>
      {/* The case: the thread and the one action the school has. */}
      <Drawer open={Boolean(selected)} onOpenChange={(open: boolean) => !open && setSelected(null)}>
        <DrawerContent className="w-full border-l border-border bg-card sm:max-w-[480px]">
          <DrawerHeader className="border-b border-border px-[18px] py-4">
            <DrawerTitle className="text-[15px] font-semibold">
              {detail.data?.title ?? selected?.title ?? "Solicitud"}
            </DrawerTitle>
            <DrawerDescription className="font-mono text-[12px] text-muted-foreground">
              {detail.data?.code ?? selected?.code}
            </DrawerDescription>
          </DrawerHeader>

          <div className="flex-1 overflow-y-auto px-[18px] py-4">
            {detail.isLoading ? (
              <div className="h-24 animate-pulse rounded-xl bg-muted" aria-hidden />
            ) : detail.data ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone={statusTone(detail.data.status)} dot>
                    {statusLabel(detail.data.status)}
                  </Chip>
                  <Chip tone="muted">
                    {CATEGORY_LABELS[detail.data.category] ?? detail.data.category}
                  </Chip>
                </div>

                <ol className="mt-4 space-y-3">
                  {detail.data.messages.map((message) => (
                    <li
                      key={message.id}
                      className={`rounded-xl border p-3 ${
                        message.author_role === "plataforma"
                          ? "border-border bg-secondary"
                          : "border-primary/30 bg-primary-soft"
                      }`}
                    >
                      <p className="text-[12.4px] font-semibold">
                        {message.author_name}
                        <span className="ml-1.5 font-normal text-muted-foreground">
                          {message.author_role === "plataforma" ? "· Plataforma" : "· Colegio"}
                        </span>
                      </p>
                      <p className="mt-1 text-[13.2px] leading-relaxed">{message.body}</p>
                      {message.attachment_ids.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {message.attachment_ids.map((attachment) => (
                            <li key={attachment}>
                              <a
                                href={fileUrl(attachment) ?? "#"}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-idx border border-border bg-card px-2.5 py-1 text-[12px] font-medium text-foreground transition-colors hover:bg-secondary"
                              >
                                <Paperclip
                                  className="size-3.5 shrink-0"
                                  strokeWidth={1.9}
                                  aria-hidden
                                />
                                {fileNameFromPath(attachment)}
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="mt-1.5 font-mono text-[11.6px] text-muted-foreground">
                        {shortDate(message.created_at)}
                      </p>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="text-[13px] text-muted-foreground">No se pudo cargar la solicitud.</p>
            )}
          </div>

          {selected && (
            <div className="border-t border-border px-[18px] py-4">
              <Button
                type="button"
                icon={Send}
                onClick={() => {
                  if (!canWrite) return;
                  setReplyOpen(true);
                }}
                aria-disabled={!canWrite}
                aria-describedby={canWrite ? undefined : "soporte-write-reason"}
                title={
                  canWrite
                    ? "Agregar información al hilo"
                    : "Esta acción la hace el administrador principal del colegio."
                }
              >
                Agregar información
              </Button>
              <p className="mt-3 text-[12px] text-muted-foreground">
                El caso no lo resuelve el colegio: eso lo hace el equipo de Lumen.
              </p>
              <DrawerClose className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-idx border border-input bg-card px-[15px] py-2 text-[13.2px] font-medium text-foreground transition-colors hover:bg-secondary">
                <X className="size-[15.5px]" strokeWidth={1.9} aria-hidden />
                Cerrar
              </DrawerClose>
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}
