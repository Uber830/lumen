// =============================================================================
// The figures, written the way the language writes them.
// -----------------------------------------------------------------------------
// Colombia writes the decimal with a comma, so a grade of 3.80 is read
// "3,80" and an average of 4 is read "4,0". The screens show the figures
// with the comma of the language, and the number of decimals is decided by
// the caller: an average of a course reads with one, a grade with two.
//
// The teacher and the student read the same product, so the same figure
// must look the same in both panels.
// =============================================================================

/**
 * A figure with the decimal comma of the language.
 *
 * A missing figure reads as a dash: it is the mark the tables use for
 * "there is nothing here".
 */
export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(digits).replace(".", ",");
}
