// =============================================================================
// The content of a task: the consignas and the criteria of evaluation.
// -----------------------------------------------------------------------------
// The task keeps one text for both: the description. The module of
// creation writes the two parts apart and the student reads them apart,
// and `description-parts.ts` is the one that knows where the seam is.
// =============================================================================

import { composeDescription, splitDescription } from "@/features/teacher/description-parts";

/** The heading that separates the consignas from the criteria. */
export const TASK_CRITERIA_HEADING = "Criterios de evaluación";

/** The description of a task, with the consignas and the criteria. */
export function composeTaskDescription(consignas: string, criterios: string): string | null {
  return composeDescription(consignas, criterios, TASK_CRITERIA_HEADING);
}

/** The two parts of the description of a task. */
export function splitTaskDescription(description: string | null | undefined): {
  consignas: string;
  criterios: string;
} {
  const { first, second } = splitDescription(description, TASK_CRITERIA_HEADING);
  return { consignas: first, criterios: second };
}
