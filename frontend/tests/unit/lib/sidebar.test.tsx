import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
  getCollapsedSidebar,
  setCollapsedSidebar,
  SIDEBAR_STORAGE_KEY,
  subscribeSidebar,
  useCollapsedSidebar,
} from "@/lib/sidebar";

import { mount } from "../../support/render";

describe("the shape of the left rail", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts expanded", () => {
    expect(getCollapsedSidebar()).toBe(false);
  });

  it("remembers the choice in the browser", () => {
    setCollapsedSidebar(true);

    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("1");
    expect(getCollapsedSidebar()).toBe(true);
  });

  it("tells the subscribers that the rail changed", () => {
    let calls = 0;
    const unsubscribe = subscribeSidebar(() => {
      calls += 1;
    });

    setCollapsedSidebar(true);
    setCollapsedSidebar(false);
    unsubscribe();
    setCollapsedSidebar(true);

    expect(calls).toBe(2);
  });

  it("picks up the stored preference after the mount", async () => {
    // The server always sends the rail expanded: the client reads the
    // preference once it is mounted, so the two never disagree.
    localStorage.setItem(SIDEBAR_STORAGE_KEY, "1");

    let value = false;

    function Probe() {
      const [collapsed] = useCollapsedSidebar();
      value = collapsed;
      return null;
    }

    const { cleanup } = await mount(<Probe />);

    expect(value).toBe(true);

    await cleanup();
  });
});
