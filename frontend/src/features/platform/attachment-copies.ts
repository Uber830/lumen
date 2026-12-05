// The copies of the files that an answer carries.
// A file lives in the store of the school of the case, so the cases of one school
// share a copy and the cases of another get their own. The plan is computed here
// because it is a rule of the product, not a detail of a screen.

import type { PickedAttachment } from "@/features/admin/support-attachments";
import type { CaseSummary } from "@/lib/platform/types";

/** One school that receives a copy of the files. */
type AttachmentCopy = {
  /** The school the copies belong to. */
  schoolId: string;
  /** The case that opens the door of the upload for this school. */
  caseId: string;
  /** The files to copy there. */
  attachments: PickedAttachment[];
};

/** The copies to make, one per school. The cases without a school have nowhere to keep a file: they
 *  are left out and the answer goes without it. */
export function planAttachmentCopies(
  cases: CaseSummary[],
  attachments: PickedAttachment[],
): AttachmentCopy[] {
  const copies = new Map<string, AttachmentCopy>();

  for (const item of cases) {
    if (!item.school_id) continue;
    const existing = copies.get(item.school_id);
    if (existing) continue;
    copies.set(item.school_id, {
      schoolId: item.school_id,
      caseId: item.id,
      attachments: [...attachments],
    });
  }

  return [...copies.values()];
}

/** The paths of the files the answer of a case carries: stored per school, so each copy of the same
 *  file keeps its own path. */
export function attachmentPathsForCase(
  copies: AttachmentCopy[],
  schoolId: string | null,
  paths: Map<string, string[]>,
): string[] {
  if (!schoolId) return [];
  if (!copies.some((item) => item.schoolId === schoolId)) return [];
  return paths.get(schoolId) ?? [];
}
