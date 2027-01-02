import { describe, expect, it } from "vitest";
import { blogPageId, replacePageId, slugsCarriedByBundle } from "./blog-types";

// An article's page id is `blog:<slug>`, and share links store that id. When
// the slug is edited, every stored reference has to move to the new id so a
// link that was already sent keeps opening the article.
describe("replacePageId", () => {
  const oldId = blogPageId("first-blog-article-of-the-new-year");
  const newId = blogPageId("3-reasons-dream-wild-cat-food-matters");

  it("moves a bundle's reference onto the article's new address", () => {
    expect(replacePageId([oldId], oldId, newId)).toEqual([newId]);
  });

  it("keeps the other pages in the bundle in their original order", () => {
    expect(replacePageId(["calculator", oldId], oldId, newId)).toEqual([
      "calculator",
      newId,
    ]);
  });

  it("leaves page ids that point at other pages alone", () => {
    expect(replacePageId(["calculator"], oldId, newId)).toEqual(["calculator"]);
  });
});

// The Pages library is early-access content: a public read of an article is
// only allowed for a share link that actually carries it, so a member cannot
// read the article by guessing its address.
describe("slugsCarriedByBundle", () => {
  const slug =
    "3-reasons-dream-wild-cat-foods-6-fish-blend-matters-to-your-cat";

  it("returns the article a bundle carries", () => {
    expect(slugsCarriedByBundle([blogPageId(slug)], [slug])).toEqual([slug]);
  });

  it("returns nothing for a bundle that carries only the calculator", () => {
    expect(slugsCarriedByBundle(["calculator"], [slug])).toEqual([]);
  });

  it("returns nothing for a bundle that carries a different article", () => {
    expect(
      slugsCarriedByBundle([blogPageId("some-other-article")], [slug]),
    ).toEqual([]);
  });
});
