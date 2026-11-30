// =============================================================================
// The state of the work that is being reviewed.
// -----------------------------------------------------------------------------
// A task and an evaluation are reviewed the same way, and both say the
// same things about the work of each student. The states and their
// labels live here, so that the two sheets do not spell them twice.
// =============================================================================

/** The state of a student in an activity. */
export type ReviewState = "pending" | "graded" | "none";

/** The label of each state, in the words the teacher reads. */
export const REVIEW_STATE_LABEL: Record<ReviewState, string> = {
  pending: "Por calificar",
  graded: "Calificada",
  none: "Sin entregar",
};
