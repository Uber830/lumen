import { Check, Link2, Upload } from "lucide-react";
import { type Dispatch, type RefObject, type SetStateAction } from "react";

import { cn } from "@/lib/utils";

export function OriginStep({
  origin,
  setOrigin,
  inputRef,
  onPickFile,
  file,
  fileId,
  externalUrl,
  setExternalUrl,
}: {
  origin: "upload" | "link";
  setOrigin: Dispatch<SetStateAction<"upload" | "link">>;
  inputRef: RefObject<HTMLInputElement | null>;
  onPickFile: (picked: File | null) => Promise<void>;
  file: File | null;
  fileId: string | null;
  externalUrl: string;
  setExternalUrl: Dispatch<SetStateAction<string>>;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          {
            value: "upload" as const,
            icon: Upload,
            label: "Subir archivos",
            hint: "PDF, EPUB, DOCX, MP4 o ZIP",
          },
          {
            value: "link" as const,
            icon: Link2,
            label: "Enlazar contenido externo",
            hint: "URL de un recurso ya publicado",
          },
        ].map((choice) => (
          <button
            key={choice.value}
            type="button"
            onClick={() => setOrigin(choice.value)}
            aria-pressed={origin === choice.value}
            className={cn(
              "rounded-lg border p-4 text-left transition-colors",
              origin === choice.value
                ? "border-primary bg-primary-soft"
                : "border-border hover:border-line-2",
            )}
          >
            <choice.icon
              className={cn(
                "mb-2 size-5",
                origin === choice.value ? "text-primary" : "text-muted-foreground",
              )}
              strokeWidth={1.9}
              aria-hidden
            />
            <span className="block text-sm font-semibold">{choice.label}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{choice.hint}</span>
          </button>
        ))}
      </div>

      {origin === "upload" ? (
        <div>
          <input
            ref={inputRef}
            type="file"
            className="sr-only"
            onChange={(event) => void onPickFile(event.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="w-full rounded-lg border border-dashed border-line-2 px-4 py-6 text-center transition-colors hover:border-primary hover:bg-primary-soft"
          >
            <Upload className="mx-auto mb-2 size-6 text-primary" strokeWidth={1.9} aria-hidden />
            <span className="block text-sm font-semibold">
              Arrastra el archivo aquí o haz clic para buscar
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              El nombre del archivo se usa como título inicial.
            </span>
          </button>
          {file && (
            <p className="mt-2 flex items-center gap-2 text-sm">
              <Check className="size-4 text-success" strokeWidth={1.9} aria-hidden />
              {file.name}
              <span className="text-xs text-muted-foreground">
                {fileId ? "subido" : "subiendo…"}
              </span>
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">URL del recurso</span>
            <input
              value={externalUrl}
              onChange={(event) => setExternalUrl(event.target.value)}
              placeholder="https://…"
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary"
            />
          </label>
          <p className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-xs text-warning">
            El enlace no se descarga ni se respalda: si el recurso externo deja de estar disponible,
            los docentes lo verán como no disponible.
          </p>
        </div>
      )}
    </div>
  );
}
