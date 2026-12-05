// The figures, written the way the language writes them.
// Colombia writes the decimal with a comma, and the caller decides the decimals: an average
// reads with one, a grade with two. The teacher and the student read the same product, so a
// figure looks the same in both panels.

/** A figure with the decimal comma of the language. A missing figure reads as a dash, the
 *  mark the tables use for "there is nothing here". */
export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(digits).replace(".", ",");
}
