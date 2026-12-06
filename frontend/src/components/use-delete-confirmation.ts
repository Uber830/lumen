import { useState } from "react";

type DeleteTarget = {
  id: string;
  /** The name of the row: "el curso 4to A". */
  title: string;
  description?: string;
  /** A different label for the destructive button, when it fits better. */
  confirmLabel?: string;
};

/** The "are you sure?" state before deleting a row; the generic carries the row's extra fields. */
export function useDeleteConfirmation<T extends DeleteTarget = DeleteTarget>() {
  const [target, setTarget] = useState<T | null>(null);
  return {
    target,
    ask: (next: T) => setTarget(next),
    close: () => setTarget(null),
  };
}

export type DeleteConfirmationResult = ReturnType<typeof useDeleteConfirmation>;
