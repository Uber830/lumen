// A task and an evaluation are reviewed the same way, so the states and their labels
// live here instead of twice.

export type ReviewState = "pending" | "graded" | "none";

export const REVIEW_STATE_LABEL: Record<ReviewState, string> = {
  pending: "Por calificar",
  graded: "Calificada",
  none: "Sin entregar",
};
