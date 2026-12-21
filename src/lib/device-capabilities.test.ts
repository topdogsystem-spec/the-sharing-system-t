import { describe, expect, it } from "vitest";
import { detectTextCapability } from "./device-capabilities";

// The rule the share dialog depends on: offer "Text" only where an `sms:` link
// actually reaches a messaging app.
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const LINUX =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const CHROMEBOOK =
  "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

describe("detectTextCapability", () => {
  it("offers Text on an iPhone", () => {
    expect(
      detectTextCapability({ userAgent: IPHONE, maxTouchPoints: 5 }).canText,
    ).toBe(true);
  });

  it("offers Text on Android", () => {
    expect(
      detectTextCapability({ userAgent: ANDROID, maxTouchPoints: 5 }).canText,
    ).toBe(true);
  });

  it("offers Text on an iPad that reports a Macintosh user agent", () => {
    expect(
      detectTextCapability({ userAgent: MAC, maxTouchPoints: 5 }).canText,
    ).toBe(true);
  });

  it("offers Text on a macOS desktop, which hands sms: to Messages", () => {
    expect(
      detectTextCapability({ userAgent: MAC, maxTouchPoints: 0 }).canText,
    ).toBe(true);
  });

  it("hides Text on a Windows desktop", () => {
    expect(
      detectTextCapability({ userAgent: WINDOWS, maxTouchPoints: 0 }).canText,
    ).toBe(false);
  });

  it("hides Text on Linux and ChromeOS desktops", () => {
    expect(
      detectTextCapability({ userAgent: LINUX, maxTouchPoints: 0 }).canText,
    ).toBe(false);
    expect(
      detectTextCapability({ userAgent: CHROMEBOOK, maxTouchPoints: 0 })
        .canText,
    ).toBe(false);
  });

  it("trusts the browser's own mobile hint over the user agent", () => {
    expect(
      detectTextCapability({
        userAgent: WINDOWS,
        maxTouchPoints: 0,
        mobileHint: true,
      }).canText,
    ).toBe(true);
  });
});
