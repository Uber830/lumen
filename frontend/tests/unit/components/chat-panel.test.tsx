// The panel of messages: the thread reads from the oldest message to the
// newest one, and the field of writing is a box that grows, not a line.

import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import type { SessionContext } from "@/lib/auth/functions";

import { mount } from "../../support/render";

const session: SessionContext = {
  user: { id: "u1", email: "docente@sagcor.edu.co" },
  profile: null,
  memberships: [],
  platformRole: null,
  primarySchoolId: "s1",
  currentPeriod: null,
  permissions: [],
  school: null,
};

// The server sends the messages the newest first, the way it sends any
// list of the newest things.
const messages = [
  {
    id: "m2",
    conversation_id: "c1",
    sender_id: "u2",
    body: "El segundo mensaje",
    sent_at: "2026-03-02T10:00:00Z",
    sender_name: "Ana Restrepo",
  },
  {
    id: "m1",
    conversation_id: "c1",
    sender_id: "u1",
    body: "El primer mensaje",
    sent_at: "2026-03-01T10:00:00Z",
    sender_name: "Julio Ramírez",
  },
];

vi.mock("@tanstack/react-router", () => ({
  useRouteContext: () => ({ session }),
  Link: ({ children }: { children?: unknown }) => children,
}));

vi.mock("@/lib/storage/hooks", () => ({
  useChatConversations: () => ({
    data: [{ id: "c1", title: "Ana Restrepo", kind: "direct", updated_at: "2026-03-02T10:00:00Z" }],
    isLoading: false,
    error: null,
  }),
  useChatMessages: () => ({ data: messages, isLoading: false, error: null }),
  useSendChatMessage: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/features/chat/use-conversations", () => ({
  useCreateChatConversation: () => ({ mutateAsync: vi.fn(), isPending: false, isError: false }),
}));

/** The screens that are still mounted, so that they can be taken down. */
const mounted: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of mounted.splice(0)) {
    await cleanup();
  }
});

/** Render the panel and return its container, still mounted. */
async function render(): Promise<HTMLElement> {
  const { ChatPanel } = await import("@/components/chat-panel");
  const { container, cleanup } = await mount(<ChatPanel session={session} />);
  mounted.push(cleanup);
  return container;
}

describe("the panel of messages", () => {
  it("reads the thread from the oldest message to the newest one", async () => {
    const container = await render();

    const cuerpos = Array.from(container.querySelectorAll("p")).map((p) => p.textContent);
    const primero = cuerpos.findIndex((t) => t === "El primer mensaje");
    const segundo = cuerpos.findIndex((t) => t === "El segundo mensaje");

    expect(primero).toBeGreaterThan(-1);
    expect(segundo).toBeGreaterThan(-1);
    // The oldest one is the first of the thread, the newest one is the
    // last: the one that is next to the field of writing.
    expect(primero).toBeLessThan(segundo);
  });

  it("has a field of writing that grows, and not a single line", async () => {
    const container = await render();

    const campo = container.querySelector("textarea");
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute("rows")).toBe("3");
    expect(campo?.getAttribute("aria-label")).toBe("Mensaje");
  });
});
