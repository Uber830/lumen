import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { useSupportAccess } from "@/lib/platform/hooks";

import { mount } from "../../../support/render";

const get = vi.fn();

vi.mock("@/lib/api/client", () => ({
  api: {
    get: (path: string, query?: unknown) => get(path, query),
  },
  apiBaseUrl: "http://api.test",
  ApiError: class ApiError extends Error {
    status: number;
    code: string;
    body: unknown;
    constructor(status: number, message: string, code = "", body: unknown = null) {
      super(message);
      this.status = status;
      this.code = code;
      this.body = body;
    }
  },
}));

/** The panel of the access reads the rows of the list, not the envelope. */
function Probe() {
  const { data } = useSupportAccess(null);
  if (data === undefined) return <span>cargando</span>;
  return <span>{data.length + " acceso(s)"}</span>;
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("la lista de accesos del equipo de la plataforma", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({
      items: [
        {
          membership_id: "m1",
          school_id: "s1",
          user_id: "u1",
          username: "super",
          full_name: "Equipo Lumen",
          support_until: "2026-12-18T18:00:00Z",
          reason: "Caso SOL-1001",
          status: "activo",
        },
        {
          membership_id: "m2",
          school_id: "s2",
          user_id: "u2",
          username: "soporte",
          full_name: "Ana Soporte",
          support_until: "2026-12-18T18:00:00Z",
          reason: "Caso SOL-1002",
          status: "expirado",
        },
      ],
    });
  });

  it("lee las filas de la respuesta, no el sobre que las envuelve", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { container, cleanup } = await mount(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );

    await flush();

    expect(container.textContent).toBe("2 acceso(s)");

    await cleanup();
  });
});
