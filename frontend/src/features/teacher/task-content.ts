// The task keeps one text for both parts; `description-parts.ts` knows where the seam is.

import { composeDescription, splitDescription } from "@/features/teacher/description-parts";

const TASK_CRITERIA_HEADING = "Criterios de evaluación";

export function composeTaskDescription(consignas: string, criterios: string): string | null {
  return composeDescription(consignas, criterios, TASK_CRITERIA_HEADING);
}

export function splitTaskDescription(description: string | null | undefined): {
  consignas: string;
  criterios: string;
} {
  const { first, second } = splitDescription(description, TASK_CRITERIA_HEADING);
  return { consignas: first, criterios: second };
}
