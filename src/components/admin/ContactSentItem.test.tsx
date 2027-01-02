// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(cleanup);

// The row calls one server function on delete; nothing may reach the network.
vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/share-tokens.functions", () => ({
  deleteShareToken: vi.fn(async () => ({ ok: true })),
}));

import type { ContactActivityItem } from "@/lib/contact-types";
import { ContactSentItem } from "./ContactSentItem";

const blogId = "blog:puppy-food-fundamentals-for-new-puppy-parents";

const item = (
  over: Partial<ContactActivityItem> = {},
): ContactActivityItem => ({
  id: "bundle-token",
  kind: "bundle",
  title: "For your new puppy",
  shareToken: "token-1",
  pageType: "bundle",
  youtubeId: null,
  pageIds: [blogId],
  pageTitles: {
    [blogId]: "Puppy Food Fundamentals for New Puppy Parents",
  },
  purchased: false,
  views: 2,
  buyClicks: 0,
  learnMoreClicks: 0,
  completions: 0,
  watchedPct: 0,
  videoBreakdown: [],
  occurredAt: "2027-01-02T03:28:59.505Z",
  ...over,
});

// A send that carried a blog article lists it under Bundle Contents by its
// name — abbreviated to fit the narrow column — with the amber blog mark,
// never as its raw `blog:<slug>` page id.
describe("ContactSentItem page rows", () => {
  it("names a blog article by its abbreviated title with the blog icon", () => {
    render(<ContactSentItem item={item()} />);
    const title = screen.getByText("Puppy Food Fundamentals…");
    expect(title.getAttribute("title")).toBe(
      "Puppy Food Fundamentals for New Puppy Parents",
    );
    expect(title.previousElementSibling?.getAttribute("class")).toContain(
      "text-blog-icon",
    );
    expect(screen.queryByText(/blog:/)).toBeNull();
  });

  it("keeps the calculator's own name and green icon", () => {
    render(
      <ContactSentItem
        item={item({ pageIds: ["calculator"], pageTitles: {} })}
      />,
    );
    const title = screen.getByText("Dog Food Calculator");
    expect(title.previousElementSibling?.getAttribute("class")).toContain(
      "text-calc-icon",
    );
  });
});
