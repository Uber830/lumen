import { FileText } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Button, Callout } from "@/components/ui-kit";
import type { QuestionDraft } from "@/features/teacher/evaluation-draft";

import { LETTERS } from "./letters";

export function QuestionPreviewDialog({
  preview,
  setPreview,
  current,
}: {
  preview: boolean;
  setPreview: Dispatch<SetStateAction<boolean>>;
  current: QuestionDraft | null;
}) {
  return (
    <Dialog open={preview} onOpenChange={setPreview}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Así ve la pregunta el estudiante</DialogTitle>
          <DialogDescription>
            Sin la respuesta correcta ni la explicación: así le llega al curso.
          </DialogDescription>
        </DialogHeader>

        {current ? (
          <div className="space-y-3">
            <Callout tone="info" icon={FileText}>
              {current.prompt.trim() || "El estudiante ve las preguntas que están escritas."}
            </Callout>
            {current.kind === "multiple_choice" || current.kind === "multiple" ? (
              <ul className="space-y-1.5">
                {current.options.map((option, index) => (
                  <li
                    key={index}
                    className="flex items-center gap-2 rounded-idx border border-border px-3 py-2 text-[13px]"
                  >
                    <b className="font-mono text-[11.5px] text-muted-foreground">
                      {LETTERS[index] ?? index + 1}
                    </b>
                    <span>{option || `Opción ${LETTERS[index] ?? index + 1}`}</span>
                    {current.kind === "multiple" ? (
                      <span className="ml-auto font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
                        Casillas
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : current.kind === "true_false" ? (
              <Callout tone="info" icon={FileText}>
                El estudiante elige entre verdadero y falso.
              </Callout>
            ) : (
              <Callout tone="info" icon={FileText}>
                El estudiante escribe su respuesta en un campo de texto.
              </Callout>
            )}
            <p className="text-[12px] text-muted-foreground">
              La respuesta correcta y la explicación solo las ve el docente, y el estudiante después
              de que publiques la nota.
            </p>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="primary" onClick={() => setPreview(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
