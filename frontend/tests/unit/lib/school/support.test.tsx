import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { useSchoolSupportCases, useUploadSupportAttachment } from "@/lib/school/support";

import { mount } from "../../../support/render";

/** Mount a probe that uses the hooks and wait for the request to settle. */
async function renderProbe(Probe: () => React.ReactNode) {
  const client = new QueryClient();
  const mounted = await mount(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
  // The answer arrives a moment later: the query is in flight.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  return mounted;
}

describe("the list of the requests", () => {
  const requests: string[] = [];

  beforeEach(() => {
    requests.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        requests.push(url);
        return new Response(
          JSON.stringify({ items: [], total: 12, page: 2, per_page: 10, pages: 2 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks for the page it shows", async () => {
    const { apiBaseUrl } = await import("@/lib/api/client");
    let page: { total: number; pages: number } | null = null;

    function Probe() {
      const cases = useSchoolSupportCases({ page: 2, per_page: 10 });
      page = cases.data ?? null;
      return null;
    }

    const { cleanup } = await renderProbe(Probe);

    expect(requests[0]).toContain(`${apiBaseUrl}/v1/school/support/cases?`);
    expect(requests[0]).toContain("page=2");
    expect(requests[0]).toContain("per_page=10");
    expect(page!.total).toBe(12);
    expect(page!.pages).toBe(2);

    await cleanup();
  });

  it("sends the search to the server", async () => {
    const { apiBaseUrl } = await import("@/lib/api/client");

    function Probe() {
      useSchoolSupportCases({ page: 1, per_page: 10, q: "impresora" });
      return null;
    }

    const { cleanup } = await renderProbe(Probe);

    // The search does not run in the browser: it looks for the title or
    // the code of the request over every case of the school.
    expect(requests[0]).toContain(`${apiBaseUrl}/v1/school/support/cases?`);
    expect(requests[0]).toContain("q=impresora");

    await cleanup();
  });
});

describe("the upload of an attachment", () => {
  const requests: string[] = [];

  beforeEach(() => {
    requests.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        requests.push(url);
        return new Response(JSON.stringify({ id: "att-1", name: "prueba.txt", size: 10 }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("goes to the endpoint of the API", async () => {
    // The file goes straight to the address of the API in a FormData:
    // it is a string, and calling it as a function breaks the upload.
    const { apiBaseUrl } = await import("@/lib/api/client");
    let upload: ReturnType<typeof useUploadSupportAttachment> | null = null;

    function Probe() {
      upload = useUploadSupportAttachment();
      return null;
    }

    const { cleanup } = await renderProbe(Probe);

    const file = new File(["contenido"], "prueba.txt", { type: "text/plain" });
    await act(async () => {
      await upload!.mutateAsync(file);
    });

    expect(requests).toEqual([`${apiBaseUrl}/v1/school/support/attachments`]);

    await cleanup();
  });
});
