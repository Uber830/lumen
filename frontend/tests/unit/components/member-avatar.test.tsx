import { beforeEach, describe, expect, it } from "vite-plus/test";

import { MemberAvatar } from "@/components/member-avatar";

import { mount } from "../../support/render";

function render(props: React.ComponentProps<typeof MemberAvatar>) {
  return mount(<MemberAvatar {...props} />);
}

describe("MemberAvatar", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the photo when the member has one", async () => {
    const { container, cleanup } = await render({
      name: "Ana Restrepo",
      avatarUrl: "https://example.test/ana.png",
    });

    const image = container.querySelector("img");
    expect(image?.getAttribute("src")).toBe("https://example.test/ana.png");
    expect(image?.getAttribute("alt")).toBe("Foto de Ana Restrepo");

    await cleanup();
  });

  it("falls back to the initials", async () => {
    const { container, cleanup } = await render({
      name: "Ana Restrepo",
      avatarUrl: null,
    });

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("AR");

    await cleanup();
  });
});
