// Colombia writes the decimal with a comma, and the caller decides the decimals: an
// average reads with one, a grade with two.

/** A missing figure reads as the dash the tables use for "there is nothing here". */
export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(digits).replace(".", ",");
}
