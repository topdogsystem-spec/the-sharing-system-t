import { describe, expect, it } from "vitest";

import {
  buildBuyNowUrl,
  creditLifesAbundanceLinks,
  getProductUrl,
  hasProductLink,
  resolveProductUrl,
} from "./productLinks";

/**
 * The Buy Now button on each video page must point at that video's LA product
 * page. These assertions pin the mappings supplied for the newer library
 * placements, several of which deliberately reuse an existing video's page.
 */
describe("getProductUrl", () => {
  it("video 61 uses the same product page as video 34", () => {
    expect(getProductUrl("NHqXexC4TXA")).toBe(getProductUrl("DHfCCfu3tjM"));
    expect(getProductUrl("NHqXexC4TXA")).toBe(
      "https://lifesabundance.com/Category/DogFood.aspx",
    );
  });

  it("video 59 uses the same product page as video 35", () => {
    expect(getProductUrl("5DCqtJ57Asc")).toBe(getProductUrl("6lSB4yDS8-g"));
    expect(getProductUrl("5DCqtJ57Asc")).toBe(
      "https://lifesabundance.com/BalancedAxis/CoreSpray.aspx",
    );
  });

  it("videos 53, 56 and 58 use the same product page as video 37", () => {
    const expected = getProductUrl("zd7woAsYdy4");
    expect(expected).toBe(
      "https://lifesabundance.com/Pets/Supplements/CompanionSupplements.aspx",
    );
    expect(getProductUrl("-gukOE4ZPRk")).toBe(expected);
    expect(getProductUrl("c8Za0ftw150")).toBe(expected);
    expect(getProductUrl("fJxKc270ncE")).toBe(expected);
  });

  it("video 57 uses the same product page as video 38", () => {
    expect(getProductUrl("EGPcGAPUMgE")).toBe(getProductUrl("o0xcXMqVnt8"));
    expect(getProductUrl("EGPcGAPUMgE")).toBe(
      "https://lifesabundance.com/Category/DogFood.aspx",
    );
  });

  it("video 63 uses the same product page as video 36", () => {
    expect(getProductUrl("q9tYORJearA")).toBe(getProductUrl("DEX9nNGH73Q"));
    expect(getProductUrl("q9tYORJearA")).toBe(
      "https://lifesabundance.com/BalancedAxis/KeyWestSpray.aspx",
    );
  });

  it("video 60 uses the same product page as video 45", () => {
    expect(getProductUrl("ysiStQqOTFA")).toBe(getProductUrl("Q523e7G6bbs"));
    expect(getProductUrl("ysiStQqOTFA")).toBe(
      "https://lifesabundance.com/Pets/Treats/DogTreats.aspx",
    );
  });

  it("video 54 uses the same product page as video 39", () => {
    expect(getProductUrl("_-xbAa4RO0c")).toBe(getProductUrl("ttjYpDNypVI"));
    expect(getProductUrl("_-xbAa4RO0c")).toBe(
      "https://lifesabundance.com/Pets/LifesAbundance/PerformanceRecipe.aspx",
    );
  });
});

/**
 * A link edited on the Super Admin page must win over the built-in default for
 * that video, and the default must still apply when nothing was edited.
 */
describe("resolveProductUrl", () => {
  const videoId = "DHfCCfu3tjM";
  const editedUrl = "https://lifesabundance.com/NewProductPage.aspx";

  it("uses the edited link instead of the built-in default", () => {
    expect(resolveProductUrl(videoId, { [videoId]: editedUrl })).toBe(
      editedUrl,
    );
    expect(resolveProductUrl(videoId, { [videoId]: editedUrl })).not.toBe(
      getProductUrl(videoId),
    );
  });

  it("falls back to the built-in default when the video was not edited", () => {
    expect(resolveProductUrl(videoId, {})).toBe(getProductUrl(videoId));
    expect(resolveProductUrl(videoId, null)).toBe(getProductUrl(videoId));
  });

  it("keeps the rep credit on an edited link", () => {
    expect(buildBuyNowUrl(videoId, "10037947", { [videoId]: editedUrl })).toBe(
      `${editedUrl}?realname=10037947`,
    );
  });
});

/**
 * The library card colors a video's number blue only when that video has a real
 * product page. A link typed on the Super Admin page must count on its own, so
 * a video with no built-in default turns blue as soon as it is edited.
 */
describe("hasProductLink", () => {
  const noDefaultVideo = "NotInTheBuiltInMap";

  it("is true for a video with a built-in default and no edit", () => {
    expect(hasProductLink("ysiStQqOTFA")).toBe(true);
    expect(hasProductLink("ysiStQqOTFA", {})).toBe(true);
  });

  it("is false for a video with no default and no edit", () => {
    expect(hasProductLink(noDefaultVideo)).toBe(false);
    expect(hasProductLink(noDefaultVideo, {})).toBe(false);
    expect(hasProductLink(noDefaultVideo, null)).toBe(false);
    expect(hasProductLink(noDefaultVideo, { [noDefaultVideo]: "   " })).toBe(
      false,
    );
  });

  it("is true once a link is edited on the Super Admin page", () => {
    expect(
      hasProductLink(noDefaultVideo, {
        [noDefaultVideo]: "https://lifesabundance.com/NewProductPage.aspx",
      }),
    ).toBe(true);
  });
});

/**
 * A hyperlink written into a blog article must credit the sharing member the
 * same way the Shop Now / Learn More buttons do, while every other link is
 * left exactly as the admin wrote it.
 */
describe("creditLifesAbundanceLinks", () => {
  const rep = "10037947";

  it("adds the rep id to a Life's Abundance link in the article body", () => {
    const html =
      '<p>Try <a href="https://lifesabundance.com/Category/DogFood.aspx">our dog food</a> today.</p>';
    const out = creditLifesAbundanceLinks(html, rep);
    expect(out).toContain(
      'href="https://lifesabundance.com/Category/DogFood.aspx?realname=10037947"',
    );
    expect(out).toContain(">our dog food</a>");
  });

  it("replaces an existing realname instead of adding a second one", () => {
    const html =
      '<a href="https://lifesabundance.com/Home.aspx?realname=999">shop</a>';
    const out = creditLifesAbundanceLinks(html, rep);
    expect(out).toContain("realname=10037947");
    expect(out).not.toContain("realname=999");
  });

  it("keeps other query params and escapes the ampersand in the attribute", () => {
    const html =
      '<a href="https://lifesabundance.com/Home.aspx?x=1&amp;y=2">shop</a>';
    const out = creditLifesAbundanceLinks(html, rep);
    expect(out).toContain("?x=1&amp;y=2&amp;realname=10037947");
  });

  it("opens the credited link in a new tab", () => {
    const html = '<a href="https://lifesabundance.com/Home.aspx">shop</a>';
    expect(creditLifesAbundanceLinks(html, rep)).toContain('target="_blank"');
  });

  it("leaves links to other sites alone", () => {
    const html =
      '<a href="https://www.youtube.com/watch?v=abc">watch</a> <a href="https://example.com/x">x</a>';
    expect(creditLifesAbundanceLinks(html, rep)).toBe(html);
  });

  it("leaves the article alone when no member is sharing it", () => {
    const html = '<a href="https://lifesabundance.com/Home.aspx">shop</a>';
    expect(creditLifesAbundanceLinks(html, null)).toBe(html);
    expect(creditLifesAbundanceLinks(html, undefined)).toBe(html);
  });
});
