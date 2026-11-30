// =============================================================================
// The file that is still in the computer of the teacher.
// -----------------------------------------------------------------------------
// Before a task is published, the file the teacher attached is only a
// file in the browser: it is not in the server yet. This piece shows it
// anyway, so the teacher can see what the student is going to receive:
//
//   - a text file is read here, in the app;
//   - a PDF or an image is drawn here, in an <iframe>;
//   - anything else is named, and it is opened and downloaded from the
//     app once it is published.
// =============================================================================

import { ExternalLink } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { fileSizeLabel } from "@/features/teacher/activities/file-format";
import { cn } from "@/lib/utils";

/** Whether the text of this file can be read here. */
function isTextual(file: File): boolean {
  if (file.type.startsWith("text/")) return true;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ["txt", "md", "csv", "json", "log", "tex"].includes(extension);
}

/** Whether the file can be drawn in the page. */
function isDrawable(file: File): boolean {
  if (file.type === "application/pdf") return true;
  return file.type.startsWith("image/");
}

export function LocalFile({
  file,
  className,
}: {
  /** The file the teacher chose, before it is uploaded. */
  file: File;
  className?: string;
}) {
  // The text of the file, with the name of the file it belongs to: a
  // file that is not a text one has no text.
  const [read, setRead] = useState<{ name: string; content: string } | null>(null);

  // The address of the file in the browser, for the files that are
  // drawn: a PDF or an image.
  const url = useMemo(() => (isDrawable(file) ? URL.createObjectURL(file) : null), [file]);

  // The address is released when the file changes or the piece goes away.
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  // The text of the file, read here when it is a text file.
  useEffect(() => {
    let alive = true;
    if (!isTextual(file)) return;
    void file.text().then((content) => {
      if (alive) setRead({ name: file.name, content });
    });
    return () => {
      alive = false;
    };
  }, [file]);

  const text = read && read.name === file.name ? read.content : null;

  return (
    <div className={cn("grid gap-2", className)}>
      <p className="text-[12.2px] text-muted-foreground">
        <b className="font-medium text-foreground">{file.name}</b> · {fileSizeLabel(file.size)}
      </p>

      {text !== null ? (
        <pre className="max-h-[45vh] overflow-auto whitespace-pre-wrap rounded-idx border border-border bg-muted/30 p-3 font-mono text-[12.2px] leading-relaxed">
          {text}
        </pre>
      ) : url ? (
        file.type.startsWith("image/") ? (
          <img
            src={url}
            alt={file.name}
            className="max-h-[45vh] w-full rounded-idx border border-border object-contain"
          />
        ) : (
          <>
            <iframe
              src={url}
              title={file.name}
              className="h-[45vh] w-full rounded-idx border border-border bg-card"
            />
            {/*
              Not every browser draws a PDF inside the page: the
              document opens in its own tab, where it is drawn by the
              browser itself.
            */}
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[12.6px] font-semibold text-primary hover:underline"
            >
              <ExternalLink className="size-[13.5px]" strokeWidth={1.9} aria-hidden />
              Abrir el documento en otra pestaña
            </a>
          </>
        )
      ) : (
        <p className="rounded-idx border border-border bg-muted/30 p-3 text-[12.6px] text-muted-foreground">
          Este documento se sube tal cual. El estudiante lo abre y lo descarga desde la tarea, y el
          docente lo vuelve a leer cuando revisa la entrega.
        </p>
      )}
    </div>
  );
}
