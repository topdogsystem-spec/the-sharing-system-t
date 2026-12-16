import { describe, expect, it } from "vitest";

import { getProductUrl } from "./productLinks";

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

  it("video 62 uses the same product page as video 36", () => {
    expect(getProductUrl("O-6qIcronYQ")).toBe(getProductUrl("DEX9nNGH73Q"));
    expect(getProductUrl("O-6qIcronYQ")).toBe(
      "https://lifesabundance.com/BalancedAxis/KeyWestSpray.aspx",
    );
  });

  it("video 63 uses the same product page as video 36", () => {
    expect(getProductUrl("q9tYORJearA")).toBe(getProductUrl("DEX9nNGH73Q"));
    expect(getProductUrl("q9tYORJearA")).toBe(
      "https://lifesabundance.com/BalancedAxis/KeyWestSpray.aspx",
    );
  });
});
