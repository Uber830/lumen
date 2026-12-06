/** The date, the way the panel writes them: 14/11/2026. */
function shortDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
}

/** The state of a simulator, in the words of the panel. */
function statusLabel(status: string): string {
  if (status === "publicado") return "Publicado";
  if (status === "en_curso") return "En curso";
  if (status === "cerrado") return "Cerrado";
  return status;
}

export { shortDate, statusLabel };
