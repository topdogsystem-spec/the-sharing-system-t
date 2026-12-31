// Which kind of device opened a shared page.
//
// Recorded once per share-page event from the request's user agent, so the
// contact manager can say what a prospect actually reads a share on — a phone
// almost always, and that is where a "Shop Now" tap happens.
//
// Pure and dependency-free (no `navigator` access) so it can be unit tested and
// called from either side of the wire.

export type DeviceKind = "mobile" | "tablet" | "desktop" | "unknown";

/** Display order: the devices a prospect is most likely to be on, first. */
export const DEVICE_KINDS: DeviceKind[] = [
  "mobile",
  "tablet",
  "desktop",
  "unknown",
];

/** Plural noun for a device kind — "Phones 6", "Desktops 2". */
export const DEVICE_KIND_LABELS: Record<DeviceKind, string> = {
  mobile: "Phones",
  tablet: "Tablets",
  desktop: "Desktops",
  unknown: "Unknown",
};

/** Singular noun for one viewer — "a phone", "a computer". */
export const DEVICE_KIND_SINGULAR: Record<DeviceKind, string> = {
  mobile: "phone",
  tablet: "tablet",
  desktop: "computer",
  unknown: "unrecognised device",
};

/**
 * The one-line explanation behind a Devices number: "2 people opened a share on
 * a phone." Used by the tile's click-to-open tooltip.
 */
export function deviceViewerSentence(kind: DeviceKind, count: number): string {
  const people = count === 1 ? "1 person" : `${count} people`;
  const article = kind === "unknown" ? "an" : "a";
  return `${people} opened a share on ${article} ${DEVICE_KIND_SINGULAR[kind]}.`;
}

// iPad and the other tablet user agents that do not say "Mobile". Checked
// before the phone patterns, because an Android tablet also matches "Android".
const TABLET_UA = /iPad|Tablet|PlayBook|Silk|Kindle|Nexus 7|Nexus 9|SM-T/i;
const MOBILE_UA =
  /iPhone|iPod|Windows Phone|IEMobile|BlackBerry|Opera Mini|Mobile\b|Android/i;
const DESKTOP_UA = /Windows NT|Macintosh|Mac OS X|CrOS|X11|Linux/i;

/**
 * Classify a user agent. Anything unrecognised — or missing — is "unknown"
 * rather than guessed at, so the report never invents a device.
 *
 * Note: iPadOS 13+ reports a desktop "Macintosh" user agent, so an iPad shows
 * up as a desktop. The behaviour is the same as any other desktop Safari.
 */
export function deviceKindFromUserAgent(
  userAgent: string | null | undefined,
): DeviceKind {
  const ua = (userAgent ?? "").trim();
  if (!ua) return "unknown";
  if (TABLET_UA.test(ua)) return "tablet";
  // Android tablets leave out the "Mobile" token that Android phones carry.
  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return "tablet";
  if (MOBILE_UA.test(ua)) return "mobile";
  if (DESKTOP_UA.test(ua)) return "desktop";
  return "unknown";
}

export function isDeviceKind(value: unknown): value is DeviceKind {
  return (
    value === "mobile" ||
    value === "tablet" ||
    value === "desktop" ||
    value === "unknown"
  );
}

/** A stored value (or null from an older row) as a known device kind. */
export function normalizeDeviceKind(
  value: string | null | undefined,
): DeviceKind {
  return isDeviceKind(value) ? value : "unknown";
}

/**
 * The device counts that have any data, in display order. An empty array means
 * nothing has been recorded yet (every share view so far predates device
 * tracking), which the card shows as a dash rather than a row of zeroes.
 */
export function deviceBreakdown(
  devices?: Partial<Record<DeviceKind, number>> | null,
): { kind: DeviceKind; count: number }[] {
  if (!devices) return [];
  return DEVICE_KINDS.map((kind) => ({
    kind,
    count: devices[kind] ?? 0,
  })).filter((entry) => entry.count > 0);
}
