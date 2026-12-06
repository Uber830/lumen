// The two labels of the row that shows a file; they live apart from the interface
// pieces so that those files only export components.

export function fileSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileTypeLabel(file: { name: string; type?: string }): string {
  const fromName = file.name.includes(".") ? file.name.split(".").pop() : "";
  const type = file.type?.split("/")[1] ?? fromName ?? "archivo";
  return type.slice(0, 4).toUpperCase();
}
