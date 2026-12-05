import { useState } from "react";

/** What is about to be deleted: the row and how to name it in the modal. */
type DeleteTarget = {
  id: string;
  /** The name of the row: "el curso 4to A". */
  title: string;
  /** What the user is about to lose. */
  description?: string;
  /** A different label for the destructive button, when it fits better. */
  confirmLabel?: string;
};

/** The "are you sure?" state before deleting a row; the generic carries the row's extra fields. */
export function useDeleteConfirmation<T extends DeleteTarget = DeleteTarget>() {
  const [target, setTarget] = useState<T | null>(null);
  return {
    target,
    /** Ask about a row. */
    ask: (next: T) => setTarget(next),
    /** Close the modal (cancel, or the deletion is done). */
    close: () => setTarget(null),
  };
}
