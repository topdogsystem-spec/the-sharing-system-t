// Turning a member's raw share-page events into per-link engagement.
//
// Pure: it takes plain rows and returns plain maps, so the contact data layer
// and the tests can both use it without a database. Everything is keyed by the
// share token, because every event is recorded against the link it happened on.

import { findVideoName } from "@/components/videoCategories";
import type { ContactStats, ContactVideoStat } from "./contact-types";
import { normalizeDeviceKind, type DeviceKind } from "./device-kind";

/** One share-page event, as stored in share_page_events. */
export type ShareEventRow = {
  share_token: string | null;
  event_type: string;
  visitor_id: string | null;
  youtube_id: string | null;
  watch_pct: number | null;
  /** "mobile" / "tablet" / "desktop" / "unknown"; null on older rows. */
  device: string | null;
  occurred_at: string;
};

/** A link (a single video page or a bundle) and the contact it went to. */
export type ShareLinkRow = { token: string; contact_id: string | null };

export const EMPTY_STATS: ContactStats = {
  linksSent: 0,
  pageViews: 0,
  buyClicks: 0,
  learnMoreClicks: 0,
  completions: 0,
  uniqueVisitors: 0,
  purchased: false,
  lastActivityAt: null,
};

/** Engagement for one video inside a single share link. */
export type VideoAgg = {
  views: number;
  buy: number;
  learn: number;
  completions: number;
  watchPcts: number[];
};

/** Engagement for one share link (a single video page or a bundle). */
export type TokenAgg = {
  views: number;
  buy: number;
  learn: number;
  completions: number;
  visitors: Set<string>;
  watchPcts: number[];
  last: string | null;
  byVideo: Map<string, VideoAgg>;
};

export const laterOf = (a: string | null, b: string | null): string | null => {
  if (!a) return b;
  if (!b) return a;
  return new Date(b).getTime() > new Date(a).getTime() ? b : a;
};

const emptyVideoAgg = (): VideoAgg => ({
  views: 0,
  buy: 0,
  learn: 0,
  completions: 0,
  watchPcts: [],
});

const emptyTokenAgg = (): TokenAgg => ({
  views: 0,
  buy: 0,
  learn: 0,
  completions: 0,
  visitors: new Set<string>(),
  watchPcts: [],
  last: null,
  byVideo: new Map<string, VideoAgg>(),
});

/** Highest watch progress reached, as a 0-100 percentage. */
export const watchedPctOf = (pcts: number[]): number =>
  pcts.length > 0 ? Math.round(Math.max(...pcts) * 100) : 0;

/** One breakdown row per video on the page, in the order they were bundled. */
export function breakdownFor(
  agg: TokenAgg | undefined,
  videoIds: string[],
): ContactVideoStat[] {
  return videoIds.map((id) => {
    const v = agg?.byVideo.get(id);
    return {
      youtubeId: id,
      videoName: findVideoName(id),
      views: v?.views ?? 0,
      buyClicks: v?.buy ?? 0,
      learnMoreClicks: v?.learn ?? 0,
      completions: v?.completions ?? 0,
      watchedPct: watchedPctOf(v?.watchPcts ?? []),
    };
  });
}

/** Which device each contact's prospects read on, counted per person. */
export type DeviceViewers = Map<string, Map<DeviceKind, Set<string>>>;

/**
 * Roll every event into per-link engagement, and into a device census per
 * contact. A view counts once per visitor per device kind, so one person
 * refreshing a page is still one phone.
 */
export function aggregateShareEvents(
  events: ShareEventRow[],
  links: { tokens: ShareLinkRow[]; bundles: ShareLinkRow[] },
): { byToken: Map<string, TokenAgg>; deviceViewersByContact: DeviceViewers } {
  // Which contact each link belongs to, so an event can be attributed without
  // re-scanning the link lists for every row.
  const contactIdByToken = new Map<string, string>();
  for (const link of [...links.tokens, ...links.bundles]) {
    if (link.contact_id) contactIdByToken.set(link.token, link.contact_id);
  }

  const byToken = new Map<string, TokenAgg>();
  const deviceViewersByContact: DeviceViewers = new Map();
  let anonymousViewers = 0;

  for (const e of events) {
    const token = e.share_token;
    if (!token) continue;

    const agg = byToken.get(token) ?? emptyTokenAgg();
    const pct =
      typeof e.watch_pct === "number" && e.watch_pct > 0 ? e.watch_pct : 1;
    if (e.event_type === "view") agg.views += 1;
    else if (e.event_type === "buy_click") agg.buy += 1;
    else if (e.event_type === "learn_more") agg.learn += 1;
    else if (e.event_type === "completion") {
      agg.completions += 1;
      agg.watchPcts.push(pct);
    }
    if (e.visitor_id) agg.visitors.add(e.visitor_id);
    agg.last = laterOf(agg.last, e.occurred_at);

    // A page view carries the device it was opened on. A view recorded before
    // device tracking started has none; it is left out of the census rather
    // than counted as "unknown", which would leave a permanent "?" in every
    // report and say nothing about the devices a prospect actually uses.
    if (e.event_type === "view" && e.device) {
      const contactId = contactIdByToken.get(token);
      if (contactId) {
        const kind = normalizeDeviceKind(e.device);
        const perKind =
          deviceViewersByContact.get(contactId) ??
          new Map<DeviceKind, Set<string>>();
        const viewers = perKind.get(kind) ?? new Set<string>();
        // A view almost always has a visitor id; one without still counts once
        // rather than being dropped from the report.
        viewers.add(e.visitor_id ?? `anonymous-${(anonymousViewers += 1)}`);
        perKind.set(kind, viewers);
        deviceViewersByContact.set(contactId, perKind);
      }
    }

    // Per-video breakdown — views, clicks and completions all carry a
    // youtube_id, so every video on a bundle gets its own counts.
    if (e.youtube_id) {
      const v = agg.byVideo.get(e.youtube_id) ?? emptyVideoAgg();
      if (e.event_type === "view") v.views += 1;
      else if (e.event_type === "buy_click") v.buy += 1;
      else if (e.event_type === "learn_more") v.learn += 1;
      else if (e.event_type === "completion") {
        v.completions += 1;
        v.watchPcts.push(pct);
      }
      agg.byVideo.set(e.youtube_id, v);
    }
    byToken.set(token, agg);
  }

  return { byToken, deviceViewersByContact };
}
