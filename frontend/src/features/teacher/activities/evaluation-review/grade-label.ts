/** The note as the app writes it: the server sends "7.00", without the zeros of the database. */
export function gradeLabel(score: number | string | null | undefined): string {
  if (score === null || score === undefined) return "—";
  const value = Number(score);
  return Number.isNaN(value) ? "—" : String(value);
}
