// Client helper for recording share-page events (views, Buy Now clicks, and
// video completions) attributed to the sharing rep via their opaque token.
// Provides a stable anonymous visitor id (stored in localStorage) so the
// dashboard can count unique visitors without identifying anyone.

import { useServerFn } from "@tanstack/react-start";
import { recordSharePageEvent } from "@/lib/share-tracking.functions";

const VISITOR_KEY = "tss_visitor_id";

// Read or create a persistent anonymous visitor id. Used only to dedupe
// views per visitor on the rep dashboard — never tied to a name or account.
export function getVisitorId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
      window.localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

// Hook used by the share pages to fire view, buy-click, and completion
// events. All are fire-and-forget — a failed track never blocks playback or
// the Buy Now navigation.
export function useShareTracking() {
  const record = useServerFn(recordSharePageEvent);

  const trackView = (params: {
    token: string;
    pageType: "video" | "bundle";
    youtubeId?: string;
  }) => {
    record({
      data: { ...params, eventType: "view", visitorId: getVisitorId() },
    }).catch(() => {});
  };

  const trackBuyClick = (params: {
    token: string;
    pageType: "video" | "bundle";
    youtubeId?: string;
  }) => {
    record({
      data: { ...params, eventType: "buy_click", visitorId: getVisitorId() },
    }).catch(() => {});
  };

  // Record a video completion (watched to the end) on a share page, attributed
  // to the sharing rep via their opaque token. Fired by the YouTube IFrame API
  // onStateChange ENDED event. Best-effort — never blocks playback.
  const trackCompletion = (params: {
    token: string;
    pageType: "video" | "bundle";
    youtubeId?: string;
  }) => {
    record({
      data: {
        ...params,
        eventType: "completion",
        visitorId: getVisitorId(),
        watchPct: 1.0,
      },
    }).catch(() => {});
  };

  // Record a "Learn More" button click on a share page, attributed to the
  // sharing rep via their opaque token. Best-effort — never blocks navigation.
  const trackLearnMore = (params: {
    token: string;
    pageType: "video" | "bundle";
    youtubeId?: string;
  }) => {
    record({
      data: { ...params, eventType: "learn_more", visitorId: getVisitorId() },
    }).catch(() => {});
  };

  return { trackView, trackBuyClick, trackCompletion, trackLearnMore };
}
