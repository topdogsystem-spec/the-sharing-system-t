import { describe, expect, it } from "vitest";

import { findVideoNum } from "./videoCategories";

// A favorited video is stored without its library number, so the card resolves
// it from the category the video was saved from. Favorites saved from the
// Favorites / All Videos views carry that pseudo badge instead of a real one —
// the card must still show the number it had in its own category.
describe("findVideoNum", () => {
  it("finds the number from the video's own category", () => {
    expect(findVideoNum("Furry Fans", "WcB4PTD4XJY")).toBe(2);
  });

  it("still finds the number when the badge is a pseudo category", () => {
    expect(findVideoNum("Favorites", "WcB4PTD4XJY")).toBe(2);
    expect(findVideoNum("All Videos", "WcB4PTD4XJY")).toBe(2);
  });

  it("finds the number when no badge is known at all", () => {
    expect(findVideoNum("", "WcB4PTD4XJY")).toBe(2);
  });

  it("returns undefined for a video that is not in the library", () => {
    expect(findVideoNum("Favorites", "not-a-real-video-id")).toBeUndefined();
  });
});
