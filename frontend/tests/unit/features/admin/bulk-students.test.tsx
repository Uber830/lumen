import { describe, expect, it } from "vite-plus/test";

import { parseNames } from "@/lib/school/bulk";

describe("parseNames", () => {
  it("takes one name per line and leaves the empty ones out", () => {
    expect(parseNames("Ana Test\n\n  Mateo Test  \n")).toEqual(["Ana Test", "Mateo Test"]);
  });

  it("gives an empty list when there is nothing written", () => {
    expect(parseNames("   \n\n")).toEqual([]);
  });
});
