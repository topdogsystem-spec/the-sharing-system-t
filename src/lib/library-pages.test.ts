import { describe, expect, it } from "vitest";
import {
  MAX_BUNDLE_ITEMS,
  bundleContentsLabel,
  bundleItemCount,
} from "./library-pages";

// The bundle footer must count pages as well as videos: a bundle of two videos
// plus the calculator is three items, not two.
describe("bundleContentsLabel", () => {
  it("counts videos and pages together", () => {
    expect(bundleContentsLabel(["a", "b"], ["calculator"])).toBe(
      "2 videos + 1 page",
    );
  });

  it("says just the videos when no page is in the bundle", () => {
    expect(bundleContentsLabel(["a", "b"], [])).toBe("2 videos");
  });

  it("says just the page when it is shared on its own", () => {
    expect(bundleContentsLabel([], ["calculator"])).toBe("1 page");
  });

  it("is empty for an empty bundle", () => {
    expect(bundleContentsLabel([], [])).toBe("");
  });
});

describe("bundleItemCount", () => {
  it("adds pages to the video count", () => {
    expect(bundleItemCount(["a", "b"], ["calculator"])).toBe(3);
  });

  it("uses the same limit for videos and pages", () => {
    expect(bundleItemCount(["a", "b", "c"], ["calculator"])).toBe(
      MAX_BUNDLE_ITEMS,
    );
  });
});
