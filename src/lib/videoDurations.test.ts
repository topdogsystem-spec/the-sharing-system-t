import { describe, expect, it } from "vitest";
import { categories } from "@/components/videoCategories";
import { formatVideoDuration, getStaticVideoDuration } from "./videoDurations";

describe("formatVideoDuration", () => {
  it("formats lengths under a minute", () => {
    expect(formatVideoDuration(21)).toBe("0:21");
  });

  it("formats lengths in minutes and seconds", () => {
    expect(formatVideoDuration(119)).toBe("1:59");
    expect(formatVideoDuration(486)).toBe("8:06");
  });

  it("formats lengths over an hour", () => {
    expect(formatVideoDuration(3725)).toBe("1:02:05");
  });

  it("returns null when there is no length", () => {
    expect(formatVideoDuration(null)).toBeNull();
    expect(formatVideoDuration(undefined)).toBeNull();
    expect(formatVideoDuration(0)).toBeNull();
  });
});

describe("library video durations", () => {
  it("has a stored duration for every real YouTube video in the library", () => {
    const ids = new Set<string>();
    const collect = (videos: { id: string }[]) => {
      for (const video of videos) {
        // Skip the non-YouTube "special" cards (e.g. the calculator test page).
        if (/^[\w-]{11}$/.test(video.id)) ids.add(video.id);
      }
    };
    for (const category of categories) {
      collect(category.videos);
      for (const sub of category.subCategories ?? []) collect(sub.videos);
    }

    const missing = [...ids].filter((id) => getStaticVideoDuration(id) == null);
    expect(missing).toEqual([]);
  });
});
