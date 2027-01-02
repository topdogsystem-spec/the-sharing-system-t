import { describe, expect, it } from "vitest";
import {
  MAX_BUNDLE_ITEMS,
  bundleContentsLabel,
  bundleItemCount,
  libraryPages,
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

// The calculator card leads with a screenshot of the calculator itself. Its
// labels sit at the edges of the shot, so the card shows the whole image at its
// own shape instead of cropping it into the 16:9 frame used for blog photos.
describe("libraryPages", () => {
  it("gives the Dog Food Calculator card an uncropped cover shot", () => {
    const calculator = libraryPages.find((page) => page.id === "calculator");
    expect(calculator?.imageUrl).toMatch(/^https:\/\//);
    expect(calculator?.imageFit).toBe("natural");
  });
});
