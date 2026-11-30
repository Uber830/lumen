// =============================================================================
// A list that is cut in pages.
// -----------------------------------------------------------------------------
// The lists of the teacher are cut the same way the lists of the admin
// are: ten rows on a page, with the same foot that says how many there
// are and the buttons to move between pages.
// =============================================================================

import { useState } from "react";

/** How many rows a list of the teacher shows on a page. */
export const TEACHER_PAGE_SIZE = 10;

/**
 * The page of a list that lives in the browser.
 *
 * The teacher gets the whole list from the server, so the cut happens
 * here. The page asked for is kept inside the list: when the list
 * shrinks, the reader lands on the last page that has rows.
 */
export function usePaginated<T>(items: T[], pageSize: number = TEACHER_PAGE_SIZE) {
  const [asked, setAsked] = useState(1);

  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(asked, pageCount);
  const visible = items.slice((page - 1) * pageSize, page * pageSize);

  return {
    page,
    pageCount,
    pageSize,
    total: items.length,
    visible,
    setPage: setAsked,
  };
}
