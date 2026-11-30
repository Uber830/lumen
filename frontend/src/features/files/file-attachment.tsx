// =============================================================================
// The row of a file that is already in the store.
// -----------------------------------------------------------------------------
// A file of the app lives in the server: the browser asks the API for
// it and the API decides who may read it. This piece is the row that
// shows the file and the three things a person does with it:
//
//   - **Leer**: the text of a .txt, a .md or a .csv is read inside the
//     app, in a dialog, without leaving the page;
//   - **Abrir**: the file opens in a new tab, where the browser draws
//     a PDF or an image;
//   - **Descargar**: the file comes down to the computer, with its own
//     name.
//
// It is used by the teacher (the material of a task, the delivery of a
// student) and by the student (what they delivered), so it lives
// outside the two folders.
// =============================================================================

import { Download, Eye, FileText, Loader2 } from "lucide-react";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Button } from "@/components/ui-kit";
import { fileUrl } from "@/lib/storage/files";
import { cn } from "@/lib/utils";

/** The kinds of file whose text can be read inside the app. */
const TEXT_EXTENSIONS = ["txt", "md", "csv", "json", "log", "tex"];

/** Whether the text of this file can be read in the app. */
function isTextual(name: string, type: string | null | undefined): boolean {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  if (TEXT_EXTENSIONS.includes(extension)) return true;
  return (type ?? "").startsWith("text/");
}

/** The name of the file, read from the path it has in the store. */
function nameOf(path: string, fallback: string | null | undefined): string {
  if (fallback) return fallback;
  const file = path.split("/").pop() ?? path;
  const dash = file.indexOf("-");
  return dash > 0 ? file.slice(dash + 1) : file;
}

/**
 * The type of the file, for the square that names it.
 *
 * The extension of the name says it better than the mime type: a text
 * file is "TXT" and not "text/plain".
 */
function typeOf(path: string, fallback: string | null | undefined): string {
  const file = path.split("/").pop() ?? path;
  const extension = file.includes(".") ? (file.split(".").pop() ?? "") : "";
  if (extension) return extension.toUpperCase().slice(0, 4);
  if (fallback) return fallback.split("/").pop()?.toUpperCase().slice(0, 4) ?? "FILE";
  return "FILE";
}

export function FileAttachment({
  path,
  name,
  type,
  detail,
  className,
}: {
  /** The path of the file in the store. */
  path: string | null | undefined;
  /** The name the file has for the person who reads it. */
  name?: string | null;
  /** The type of the file, for the square that names it. */
  type?: string | null;
  /** What the file is, next to its name. */
  detail?: string;
  className?: string;
}) {
  const [reading, setReading] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!path) return null;

  const url = fileUrl(path);
  const fileName = nameOf(path, name);
  const fileType = typeOf(path, type);
  const textual = isTextual(fileName, type);

  /** Read the text of the file and show it in the dialog. */
  async function read() {
    setReading(true);
    setError(null);
    try {
      const response = await fetch(url ?? "", { credentials: "include" });
      if (!response.ok) throw new Error("No se pudo leer el archivo.");
      setText(await response.text());
      setOpen(true);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo leer el archivo.");
    } finally {
      setReading(false);
    }
  }

  /** Bring the file down to the computer, with its own name. */
  async function download() {
    setDownloading(true);
    setError(null);
    try {
      const response = await fetch(url ?? "", { credentials: "include" });
      if (!response.ok) throw new Error("No se pudo descargar el archivo.");
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(href);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo descargar el archivo.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <div
        className={cn(
          "flex flex-wrap items-center gap-[11px] rounded-idx border border-border bg-muted/30 px-3 py-[10px]",
          className,
        )}
      >
        <span className="grid size-[34px] shrink-0 place-items-center rounded-idx bg-secondary font-mono text-[10px] font-medium text-muted-foreground">
          {fileType}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{fileName}</span>
          {detail ? (
            <span className="block truncate text-[11.6px] text-muted-foreground">{detail}</span>
          ) : null}
        </span>

        <span className="flex shrink-0 items-center gap-1.5">
          {textual ? (
            <Button
              variant="outline"
              size="xs"
              icon={reading ? Loader2 : Eye}
              onClick={() => void read()}
              disabled={reading}
            >
              Leer
            </Button>
          ) : url ? (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-idx border border-border bg-card px-2.5 py-1.5 text-[12.4px] font-semibold transition-colors hover:border-primary/45 hover:bg-primary-soft/40"
            >
              <Eye className="size-[13.5px]" strokeWidth={1.9} aria-hidden />
              Abrir
            </a>
          ) : null}

          <Button
            variant="outline"
            size="xs"
            icon={downloading ? Loader2 : Download}
            onClick={() => void download()}
            disabled={downloading}
          >
            Descargar
          </Button>
        </span>

        {error ? <p className="w-full text-[12px] text-destructive">{error}</p> : null}
      </div>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setText(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="size-4 text-primary" strokeWidth={1.9} aria-hidden />
              {fileName}
            </DialogTitle>
            <DialogDescription>
              El archivo, leído aquí mismo. También podés descargarlo.
            </DialogDescription>
          </DialogHeader>

          <pre className="max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-idx border border-border bg-muted/30 p-4 font-mono text-[12.6px] leading-relaxed">
            {text}
          </pre>
        </DialogContent>
      </Dialog>
    </>
  );
}
