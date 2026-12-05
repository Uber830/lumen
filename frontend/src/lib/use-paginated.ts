// A list that is cut in pages.
// The lists of the panel are cut the way the lists of the admin are: ten rows a page, with the
// same footer. The cut happens in the browser: the server sends the whole list.

import { useState } from "react";

/** How many rows a list shows on a page. */
export const PAGE_SIZE = 10;

/** The page of a list that lives in the browser. The page asked for is kept inside the list:
 *  when the list shrinks, the reader lands on the last page that has rows. */
export function usePaginated<T>(items: T[], pageSize: number = PAGE_SIZE) {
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
