import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import { TEACHER_PAGE_SIZE, usePaginated } from "@/features/teacher/use-paginated";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Draws what the hook returns, so the test can read it. */
function Probe({ items }: { items: number[] }) {
  const { page, pageCount, total, visible } = usePaginated(items);
  return (
    <div>
      <span data-page>{page}</span>
      <span data-pages>{pageCount}</span>
      <span data-total>{total}</span>
      <span data-visible>{visible.join(",")}</span>
    </div>
  );
}

async function render(items: number[]) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(<Probe items={items} />);
  });

  const read = (name: string) => container.querySelector(`[data-${name}]`)?.textContent ?? "";

  const result = {
    page: read("page"),
    pageCount: read("pages"),
    total: read("total"),
    visible: read("visible"),
  };

  await act(async () => {
    root.unmount();
  });
  container.remove();

  return result;
}

describe("a list that is cut in pages", () => {
  it("shows ten rows on a page, the size of the lists of the admin", async () => {
    expect(TEACHER_PAGE_SIZE).toBe(10);

    const first = await render(Array.from({ length: 37 }, (_, index) => index));
    expect(first.page).toBe("1");
    expect(first.pageCount).toBe("4");
    expect(first.total).toBe("37");
    expect(first.visible).toBe("0,1,2,3,4,5,6,7,8,9");
  });

  it("has one page when everything fits", async () => {
    const short = await render([1, 2, 3]);
    expect(short.pageCount).toBe("1");
    expect(short.visible).toBe("1,2,3");
  });

  it("has one page when the list is empty", async () => {
    const empty = await render([]);
    expect(empty.pageCount).toBe("1");
    expect(empty.total).toBe("0");
    expect(empty.visible).toBe("");
  });
});
