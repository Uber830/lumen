import { describe, expect, it } from "vite-plus/test";

import { buildMemberQuery } from "@/lib/school/community";

/**
 * The lists are filtered in the server, and `status=all` is not a status, so it must not travel.
 */
describe("the query of the community lists", () => {
  it("asks for the first page when nothing is filtered", () => {
    expect(buildMemberQuery({})).toBe("page=1&per_page=10");
  });

  it("carries the search, the status and the course", () => {
    const query = new URLSearchParams(
      buildMemberQuery({ q: "lucia", status: "activo", course_id: "c1" }),
    );

    expect(query.get("q")).toBe("lucia");
    expect(query.get("status")).toBe("activo");
    expect(query.get("course_id")).toBe("c1");
    expect(query.get("page")).toBe("1");
    expect(query.get("per_page")).toBe("10");
  });

  it("does not send the filters that mean 'all'", () => {
    const query = new URLSearchParams(buildMemberQuery({ q: "", status: "all", course_id: "all" }));

    expect(query.has("q")).toBe(false);
    expect(query.has("status")).toBe(false);
    expect(query.has("course_id")).toBe(false);
  });

  it("carries the page that is asked for", () => {
    const query = new URLSearchParams(buildMemberQuery({ page: 3 }));

    expect(query.get("page")).toBe("3");
  });
});
