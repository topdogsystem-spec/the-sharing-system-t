import { describe, expect, it } from "vitest";

import {
  deviceBreakdown,
  deviceKindFromUserAgent,
  normalizeDeviceKind,
} from "./device-kind";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID_PHONE =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const ANDROID_TABLET =
  "Mozilla/5.0 (Linux; Android 13; SM-T870) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const IPAD =
  "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";

describe("deviceKindFromUserAgent", () => {
  it("reads a phone as mobile", () => {
    expect(deviceKindFromUserAgent(IPHONE)).toBe("mobile");
    expect(deviceKindFromUserAgent(ANDROID_PHONE)).toBe("mobile");
  });

  it("reads a tablet as tablet, even when the agent also says Android", () => {
    expect(deviceKindFromUserAgent(IPAD)).toBe("tablet");
    expect(deviceKindFromUserAgent(ANDROID_TABLET)).toBe("tablet");
  });

  it("reads a computer as desktop", () => {
    expect(deviceKindFromUserAgent(WINDOWS)).toBe("desktop");
    expect(deviceKindFromUserAgent(MAC)).toBe("desktop");
  });

  it("says unknown rather than guessing when there is no agent", () => {
    expect(deviceKindFromUserAgent(null)).toBe("unknown");
    expect(deviceKindFromUserAgent("  ")).toBe("unknown");
    expect(deviceKindFromUserAgent("SomethingElse/1.0")).toBe("unknown");
  });
});

describe("normalizeDeviceKind", () => {
  it("keeps a known kind and treats anything else as unknown", () => {
    expect(normalizeDeviceKind("mobile")).toBe("mobile");
    expect(normalizeDeviceKind(null)).toBe("unknown");
    expect(normalizeDeviceKind("smart-fridge")).toBe("unknown");
  });
});

describe("deviceBreakdown", () => {
  it("lists only the devices with data, phones first", () => {
    expect(deviceBreakdown({ desktop: 2, mobile: 6, tablet: 0 })).toEqual([
      { kind: "mobile", count: 6 },
      { kind: "desktop", count: 2 },
    ]);
  });

  it("is empty when nothing has been recorded yet", () => {
    expect(deviceBreakdown(undefined)).toEqual([]);
    expect(deviceBreakdown({})).toEqual([]);
  });
});
