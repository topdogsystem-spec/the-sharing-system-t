import { describe, expect, it } from "vitest";
import { canSharePages } from "./page-share-access";

describe("canSharePages", () => {
  it("lets an admin use the Pages library", () => {
    expect(canSharePages({ isAdmin: true, isContributor: false })).toBe(true);
  });

  it("lets a calculator contributor use the Pages library", () => {
    expect(canSharePages({ isAdmin: false, isContributor: true })).toBe(true);
  });

  it("keeps a plain member out of the Pages library", () => {
    expect(canSharePages({ isAdmin: false, isContributor: false })).toBe(false);
  });
});
