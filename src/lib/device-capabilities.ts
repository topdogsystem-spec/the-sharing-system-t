// Client-safe device capability checks.
//
// There is no browser API that answers "can this device send a text message?".
// A `sms:` link has no feature-detection hook: you cannot ask the browser
// whether it will hand the URI to a messaging app, and a failed hand-off is
// silent — the page simply does nothing, which reads to the member as a broken
// button. So we infer capability from the device itself:
//
//   • Phones and tablets always ship with a messaging app.
//   • iPadOS 13+ reports a desktop "Macintosh" user agent but has multi-touch.
//   • macOS desktops hand `sms:` links to Messages.
//   • Windows, Linux and ChromeOS desktops have no SMS handler at all.
//
// The function is pure (no `navigator` access) so it can be unit tested and
// called from anywhere; `useCanText` supplies the real browser values.

export type TextCapability = {
  canText: boolean;
  /** Why we decided that — useful when debugging a report. */
  reason: string;
};

const MOBILE_UA =
  /Android|iPhone|iPod|iPad|Windows Phone|IEMobile|BlackBerry|Opera Mini|Mobile\b/i;
const MAC_UA = /Macintosh|Mac OS X/i;
// Checked only after the mobile patterns, because Android and ChromeOS user
// agents also contain "Linux".
const DESKTOP_ONLY_UA = /Windows NT|Linux|CrOS/i;

export function detectTextCapability(input: {
  userAgent: string;
  maxTouchPoints?: number;
  /** `navigator.userAgentData.mobile` when the browser exposes it. */
  mobileHint?: boolean;
}): TextCapability {
  const ua = input.userAgent ?? "";
  const touchPoints = input.maxTouchPoints ?? 0;

  if (input.mobileHint === true) {
    return { canText: true, reason: "browser reports a mobile device" };
  }
  if (MOBILE_UA.test(ua)) {
    return { canText: true, reason: "mobile device" };
  }
  // iPadOS 13+ masquerades as macOS, but a real Mac reports no touch points.
  if (MAC_UA.test(ua) && touchPoints > 1) {
    return { canText: true, reason: "iPad (desktop-class user agent)" };
  }
  if (MAC_UA.test(ua)) {
    return { canText: true, reason: "macOS hands sms: links to Messages" };
  }
  if (DESKTOP_ONLY_UA.test(ua)) {
    return { canText: false, reason: "desktop OS with no SMS handler" };
  }
  return { canText: false, reason: "unrecognized platform" };
}
