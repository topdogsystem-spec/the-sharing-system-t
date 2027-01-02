import { describe, expect, it } from "vitest";
import {
  CONTACT_PAGE_TITLE_MAX,
  abbreviateTitle,
  contactPageLabel,
  titleFromBlogSlug,
} from "./contact-page-labels";

// A send in the contact manager's Share Stats lists the pages it carried. The
// calculator keeps its name; a blog article reads as its saved title (the
// server hands the title along with the send) instead of its `blog:<slug>` id.
describe("contactPageLabel", () => {
  it("names the calculator page", () => {
    expect(contactPageLabel("calculator")).toEqual({
      id: "calculator",
      title: "Dog Food Calculator",
      kind: "calculator",
    });
  });

  it("uses the saved title for a blog article", () => {
    const label = contactPageLabel("blog:why-fresh-food", {
      "blog:why-fresh-food": "Why Fresh Food Matters",
    });
    expect(label.kind).toBe("blog");
    expect(label.title).toBe("Why Fresh Food Matters");
  });

  it("falls back to a title built from the slug when none was found", () => {
    const label = contactPageLabel("blog:why-fresh-food");
    expect(label.kind).toBe("blog");
    expect(label.title).toBe("Why fresh food");
  });
});

describe("titleFromBlogSlug", () => {
  it("turns a slug into readable words", () => {
    expect(titleFromBlogSlug("why-fresh-food-matters")).toBe(
      "Why fresh food matters",
    );
  });
});

// The bundle-contents column is narrow, so a long article title is cut at a
// word boundary with an ellipsis rather than wrapping or overflowing.
describe("abbreviateTitle", () => {
  it("leaves a short title alone", () => {
    expect(abbreviateTitle("Why Fresh Food Matters")).toBe(
      "Why Fresh Food Matters",
    );
  });

  it("cuts a long title at a word boundary with an ellipsis", () => {
    const out = abbreviateTitle(
      "Ten Things Every New Dog Owner Should Know About Food",
    );
    expect(out).toBe("Ten Things Every New Dog…");
    expect(out.length).toBeLessThanOrEqual(CONTACT_PAGE_TITLE_MAX);
  });

  it("never returns more than the limit", () => {
    const out = abbreviateTitle("Supercalifragilisticexpialidocious", 10);
    expect(out.length).toBeLessThanOrEqual(10);
    expect(out.endsWith("…")).toBe(true);
  });
});
