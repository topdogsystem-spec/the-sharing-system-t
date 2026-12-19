import { describe, expect, it } from "vitest";
import {
  ALL_VIDEOS_CATEGORY,
  FAVORITES_CATEGORY,
  resolveDefaultCategory,
} from "./library-categories";

const availableCategories = ["Furry Fans", "Real Experiences", "Why Switch"];

describe("resolveDefaultCategory", () => {
  it("returns null when the member has no saved default", () => {
    expect(
      resolveDefaultCategory({
        savedDefault: null,
        favoritesCount: 0,
        availableCategories,
      }),
    ).toBeNull();
  });

  it("opens on the saved real category", () => {
    expect(
      resolveDefaultCategory({
        savedDefault: "Real Experiences",
        favoritesCount: 0,
        availableCategories,
      }),
    ).toEqual({ category: "Real Experiences", note: null });
  });

  it("opens on All Videos when that is the saved default", () => {
    expect(
      resolveDefaultCategory({
        savedDefault: ALL_VIDEOS_CATEGORY,
        favoritesCount: 0,
        availableCategories,
      }),
    ).toEqual({ category: ALL_VIDEOS_CATEGORY, note: null });
  });

  it("opens on Favorites when the member has favorites", () => {
    expect(
      resolveDefaultCategory({
        savedDefault: FAVORITES_CATEGORY,
        favoritesCount: 3,
        availableCategories,
      }),
    ).toEqual({ category: FAVORITES_CATEGORY, note: null });
  });

  it("falls back to All Videos when Favorites is empty", () => {
    expect(
      resolveDefaultCategory({
        savedDefault: FAVORITES_CATEGORY,
        favoritesCount: 0,
        availableCategories,
      }),
    ).toEqual({
      category: ALL_VIDEOS_CATEGORY,
      note: "No favorites yet — showing all videos.",
    });
  });

  it("falls back to the first category when the saved one no longer exists", () => {
    expect(
      resolveDefaultCategory({
        savedDefault: "Retired Category",
        favoritesCount: 0,
        availableCategories,
      }),
    ).toEqual({ category: "Furry Fans", note: null });
  });
});
