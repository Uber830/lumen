import { describe, expect, it } from "vite-plus/test";

import { formatNumber } from "@/lib/format";

describe("the figures of the panels", () => {
  it("writes the decimal with the comma of the language", () => {
    expect(formatNumber(3.8)).toBe("3,80");
    expect(formatNumber(4)).toBe("4,00");
    expect(formatNumber(4.25, 1)).toBe("4,3");
  });

  it("reads a missing figure as a dash", () => {
    expect(formatNumber(null)).toBe("—");
    expect(formatNumber(undefined)).toBe("—");
    expect(formatNumber(Number.NaN)).toBe("—");
  });
});
