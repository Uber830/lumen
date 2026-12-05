// The preview of a piece of the library.
// The piece is shown as it is, so the reader sees what it is before deciding.
// The API serves the file without downloading it: an image as an image, a pdf
// in the browser reader, a video with its controls; an unpaintable format says so.

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/dialog";
import { Button } from "@/components/ui-kit";
import { ResourceViewer } from "@/features/resources/resource-viewer";
import { fetchLibraryFile, useLibraryDetail } from "@/lib/library/library";

export function LibraryPreview({
  materialId,
  onClose,
}: {
  materialId: string | null;
  onClose: () => void;
}) {
  const material = useLibraryDetail(materialId);
  const detail = material.data;
  const file = detail?.file ?? null;

  return (
    <Dialog open={Boolean(materialId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl">
        <DialogTitle className="text-[16px]">
          {detail?.title ?? (material.isLoading ? "Cargando…" : "Recurso")}
        </DialogTitle>
        <DialogDescription className="font-mono text-[12px]">
          {detail
            ? `${detail.ref} · ${file ? file.size_label : "sin archivo"}`
            : "El recurso, como se ve."}
        </DialogDescription>

        <ResourceViewer file={file} materialId={materialId} loadFile={fetchLibraryFile} />

        {detail?.description ? (
          <p className="text-[13px] text-muted-foreground">{detail.description}</p>
        ) : null}

        <div className="flex justify-end">
          <Button variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
