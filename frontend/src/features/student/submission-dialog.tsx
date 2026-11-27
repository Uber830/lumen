// =============================================================================
// The delivery of a task.
// -----------------------------------------------------------------------------
// The dialog a student opens to hand in a task: the file that goes with
// it and the comment that explains it.
//
// The file goes to the storage of the API and the delivery is a row of
// `task_submissions`. The student has one submission per task: the first
// save creates it and the next ones update it.
// =============================================================================

import { useRef, useState } from "react";
import { Download, FileText, Loader2, Paperclip, Upload, X } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Button } from "@/components/ui-kit";
import { useSaveSubmission } from "@/features/student/use-my-submissions";
import { fileUrl, uploadTaskSubmission } from "@/lib/storage/files";
import type { TaskSubmission, TaskSummary } from "@/lib/storage/types";

/** The size limit of the bucket, in bytes. */
const MAX_FILE_SIZE = 50 * 1024 * 1024;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string | null): string {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : date.toLocaleDateString("es-CO");
}

/**
 * The delivery of a task.
 *
 * The dialog is mounted for one task at a time: the screen that opens it
 * gives it the key of the task, so the form always starts from the
 * delivery that is already saved.
 */
export function SubmissionDialog({
  task,
  submission,
  schoolId,
  onClose,
}: {
  task: TaskSummary;
  submission: TaskSubmission | null;
  schoolId: string;
  onClose: () => void;
}) {
  const save = useSaveSubmission(schoolId);

  const [body, setBody] = useState(submission?.body ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [filePath, setFilePath] = useState<string | null>(submission?.file_path ?? null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function pickFile(next: File | undefined) {
    if (!next) return;
    if (next.size > MAX_FILE_SIZE) {
      setUploadError("El archivo supera el límite de 50 MB.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const uploaded = await uploadTaskSubmission({ taskId: task.id, file: next });
      setFile(next);
      setFilePath(uploaded.path);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "No se pudo subir el archivo.");
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    try {
      await save.mutateAsync({
        taskId: task.id,
        submissionId: submission?.id ?? null,
        body: body.trim() || null,
        filePath,
      });
      setFile(null);
      onClose();
    } catch {
      // The error is rendered from the mutation state below.
    }
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="max-w-xl gap-0 p-0">
        <DialogHeader className="border-b border-border px-[18px] py-4">
          <DialogTitle>{task.title}</DialogTitle>
          <DialogDescription>
            {`${task.course_subject_label} · Vence: ${formatDate(task.due_at)}`}
          </DialogDescription>
        </DialogHeader>

        {task.description ? (
          <p className="border-b border-border bg-muted px-[18px] py-3 text-[13px] text-muted-foreground">
            {task.description}
          </p>
        ) : null}

        <div className="space-y-4 px-[18px] py-4">
          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void pickFile(event.dataTransfer.files[0]);
            }}
            className="flex flex-col items-center justify-center rounded-idx border border-dashed border-border bg-muted px-4 py-6 text-center"
          >
            <Upload className="size-6 text-muted-foreground" strokeWidth={1.75} aria-hidden />
            <p className="mt-2.5 text-[13.4px] font-semibold">Arrastrá tu archivo acá</p>
            <p className="text-[12px] text-muted-foreground">PDF, DOCX o imágenes · hasta 50 MB</p>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              aria-label="Elegir el archivo de la entrega"
              onChange={(event) => {
                void pickFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <>
                  <Loader2 className="size-[15.5px] animate-spin" aria-hidden /> Subiendo...
                </>
              ) : (
                "Elegir archivo"
              )}
            </Button>
          </div>

          {uploadError ? (
            <p role="alert" className="text-[13px] text-destructive">
              {uploadError}
            </p>
          ) : null}

          {file || filePath ? (
            <div className="flex items-center gap-3 rounded-idx border border-border p-3">
              <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <p className="min-w-0 flex-1 truncate text-[13px]">
                {file ? `${file.name} (${formatSize(file.size)})` : filePath}
              </p>
              {file ? (
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setFilePath(null);
                  }}
                  aria-label="Quitar el archivo"
                  className="grid size-7 place-items-center rounded-idx text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" aria-hidden />
                </button>
              ) : null}
            </div>
          ) : null}

          <label className="block">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
              Comentario (opcional)
            </span>
            <textarea
              rows={3}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Escribí la entrega"
              className="mt-1.5 w-full rounded-idx border border-input bg-card px-3 py-2 text-[13.4px] outline-none focus:border-ring"
            />
          </label>

          {submission ? (
            <div className="rounded-idx border border-border p-3 text-[12.5px]">
              <p className="font-semibold">Entrega actual</p>
              <p className="text-muted-foreground">Estado: {submission.status}</p>
              {submission.grade ? (
                <p className="text-muted-foreground">Nota: {Number(submission.grade)}</p>
              ) : null}
              {submission.feedback ? (
                <p className="mt-1 text-foreground">{submission.feedback}</p>
              ) : null}
              {submission.file_path ? (
                <a
                  href={fileUrl(submission.file_path) ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-primary hover:underline"
                >
                  <Download className="size-3.5" aria-hidden />
                  Descargar el archivo que entregaste
                </a>
              ) : null}
            </div>
          ) : (
            <p className="flex items-start gap-2 text-[12.5px] text-muted-foreground">
              <FileText className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Todavía no entregaste esta tarea.
            </p>
          )}

          {save.isError ? (
            <p role="alert" className="text-[13px] text-destructive">
              {save.error.message}
            </p>
          ) : null}
        </div>

        <DialogFooter className="border-t border-border px-[18px] py-3">
          <Button variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
          <Button onClick={() => void submit()} disabled={save.isPending}>
            {save.isPending ? (
              <>
                <Loader2 className="size-[15.5px] animate-spin" aria-hidden /> Enviando...
              </>
            ) : submission ? (
              "Actualizar entrega"
            ) : (
              "Enviar entrega"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
