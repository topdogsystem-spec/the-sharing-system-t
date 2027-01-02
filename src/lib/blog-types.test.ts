import { describe, expect, it } from "vitest";
import { blogPageId, replacePageId } from "./blog-types";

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
