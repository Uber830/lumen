// =============================================================================
// How a file describes itself: its size and its type.
// -----------------------------------------------------------------------------
// They are the two labels of the row that shows the file, and they live
// apart from the pieces of the interface so that those files only export
// components.
// =============================================================================

/** The size of a file, the way a person reads it. */
export function fileSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The type of a file, in the square of its row. */
export function fileTypeLabel(file: { name: string; type?: string }): string {
  const fromName = file.name.includes(".") ? file.name.split(".").pop() : "";
  const type = file.type?.split("/")[1] ?? fromName ?? "archivo";
  return type.slice(0, 4).toUpperCase();
}
