// Server-only data layer for the rep-facing analytics dashboard. Reads the
// calling rep's own share_page_events + their minted share_tokens /
// share_bundles, using the admin client (bypasses RLS) — only ever reached
// after the calling server function has verified the caller's identity via
// requireSupabaseAuth, and all queries are scoped to that caller's user_id.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { findVideoName } from "@/components/videoCategories";
import { fetchYouTubeVideoMeta } from "@/lib/youtube-meta.server";
import {
  eventsForTrackedShares,
  trackedSharesOnly,
  trackedTokenSet,
} from "@/lib/share-visibility";

// Module-level cache of real YouTube titles so we don't refetch oEmbed on
// every dashboard load. Persists for the Worker's lifetime.
const youTubeTitleCache = new Map<string, string | null>();

/**
 * Resolve the real YouTube video title for a given id, using a module-level
 * cache to avoid redundant oEmbed calls. Falls back to the library name
 * from findVideoName when the real title is unavailable.
 */
async function resolveVideoTitle(youtubeId: string): Promise<string> {
  if (youTubeTitleCache.has(youtubeId)) {
    const cached = youTubeTitleCache.get(youtubeId);
    return cached ?? findVideoName(youtubeId);
  }
  const meta = await fetchYouTubeVideoMeta(youtubeId);
  const realTitle = meta.title;
  youTubeTitleCache.set(youtubeId, realTitle);
  return realTitle ?? findVideoName(youtubeId);
}

/**
 * Batch-resolve real YouTube titles for a set of ids (concurrency-limited
 * to avoid hammering the oEmbed endpoint). Returns a map of id -> title.
 */
async function resolveVideoTitles(
  youtubeIds: string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const unique = Array.from(new Set(youtubeIds.filter(Boolean)));
  const toFetch = unique.filter((id) => !youTubeTitleCache.has(id));
  // Fetch in small batches of 5 to be polite to the oEmbed endpoint.
  const BATCH = 5;
  for (let i = 0; i < toFetch.length; i += BATCH) {
    const slice = toFetch.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async (id) => {
        const meta = await fetchYouTubeVideoMeta(id);
        youTubeTitleCache.set(id, meta.title);
      }),
    );
  }
  for (const id of unique) {
    const cached = youTubeTitleCache.get(id);
    result.set(id, cached ?? findVideoName(id));
  }
  return result;
}

// Per-video breakdown for a bundle (or the single video for a video page).
export type BundleVideoStat = {
  youtubeId: string;
  videoName: string | null;
  views: number;
  buyClicks: number;
  learnMoreClicks: number;
  completions: number;
  // Watched % = completions ÷ unique viewers (NOT ÷ total views), so a
  // recipient refreshing the page adds to the view count but cannot
  // change this percentage.
  watchedPct: number;
};

export type RepPageRow = {
  token: string;
  pageType: "video" | "bundle";
  youtubeId: string | null;
  videoName: string | null;
  title: string | null;
  recipientName: string | null;
  views: number;
  buyClicks: number;
  learnMoreClicks: number;
  completions: number;
  purchased: boolean;
  uniqueVisitors: number;
  // Watched % = completions ÷ unique viewers (NOT ÷ total views), so a
  // recipient refreshing the page adds to the view count but cannot
  // change this percentage.
  watchedPct: number; // 0-100
  ctr: number; // 0-100
  createdAt: string;
  // For bundles: per-video stats. For single videos: a one-element array.
  videoBreakdown?: BundleVideoStat[];
};

export type RepDashboardData = {
  totals: {
    singleShares: number;
    bundleShares: number;
    pageViews: number;
    buyClicks: number;
    learnMoreClicks: number;
    completions: number;
    uniqueVisitors: number;
    // Customer-conversion: links the rep marked as purchased vs. total links.
    purchasedCount: number;
    totalLinks: number;
    conversionRate: number; // 0-100
    ctr: number; // 0-100
  };
  topPages: RepPageRow[];
  viewsOverTime: { date: string; views: number; buyClicks: number }[];
};

type EventRow = {
  page_type: "video" | "bundle";
  share_token: string | null;
  event_type: "view" | "buy_click" | "completion" | "learn_more";
  youtube_id: string | null;
  visitor_id: string | null;
  watch_pct: number | null;
  occurred_at: string;
};

type TokenRow = {
  token: string;
  youtube_id: string;
  created_at: string;
  recipient_name?: string | null;
  title?: string | null;
  purchased: boolean;
  /** False when the member declined to save the recipient as a contact. */
  tracked?: boolean | null;
};
type BundleRow = {
  token: string;
  video_ids: string[];
  created_at: string;
  recipient_name?: string | null;
  title?: string | null;
  purchased: boolean;
  /** False when the member declined to save the recipient as a contact. */
  tracked?: boolean | null;
};

// Loosely-typed query helper. share_page_events is not yet reflected in the
// generated Supabase types, so we query by table name and cast the rows to
// our explicit shapes below.
type LooseResult = { data: unknown[] | null; error: unknown };
const looseFrom = (table: string, columns: string, userId: string) =>
  (
    supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (col: string, val: string) => PromiseLike<LooseResult>;
        };
      };
    }
  )
    .from(table)
    .select(columns)
    .eq("user_id", userId);

export async function getRepDashboardData(
  userId: string,
): Promise<RepDashboardData> {
  const [eventsRes, tokensRes, bundlesRes] = await Promise.all([
    looseFrom(
      "share_page_events",
      "page_type, share_token, event_type, youtube_id, visitor_id, watch_pct, occurred_at",
      userId,
    ),
    looseFrom(
      "share_tokens",
      "token, youtube_id, created_at, recipient_name, title, purchased, tracked",
      userId,
    ),
    looseFrom(
      "share_bundles",
      "token, video_ids, created_at, recipient_name, title, purchased, tracked",
      userId,
    ),
  ]);

  // A send the member answered "No thanks" to (they did not want the person
  // saved as a contact) is marked untracked. The link keeps working for
  // whoever received it, but it stays out of Videos Sent and out of every
  // total on this page, so an untracked send leaves no record here.
  const tokens = trackedSharesOnly(
    (tokensRes.data ?? []) as unknown as TokenRow[],
  );
  const bundles = trackedSharesOnly(
    (bundlesRes.data ?? []) as unknown as BundleRow[],
  );
  const trackedTokens = trackedTokenSet(tokens, bundles);
  const events = eventsForTrackedShares(
    (eventsRes.data ?? []) as unknown as EventRow[],
    trackedTokens,
  );

  // Collect every distinct YouTube id referenced by this rep's links so we
  // can resolve their real YouTube titles (via oEmbed) in one batch.
  const allVideoIds = new Set<string>();
  for (const t of tokens) if (t.youtube_id) allVideoIds.add(t.youtube_id);
  for (const b of bundles)
    for (const id of b.video_ids ?? []) allVideoIds.add(id);
  const titleByYoutubeId = await resolveVideoTitles(Array.from(allVideoIds));

  // Build a lookup from token -> { pageType, youtubeId, videoName, createdAt }.
  type LinkMeta = {
    pageType: "video" | "bundle";
    youtubeId: string | null;
    videoName: string | null;
    title: string | null;
    recipientName: string | null;
    createdAt: string;
    purchased: boolean;
    videoIds: string[]; // all videos on the page (1 for single, N for bundle)
  };
  const linkByToken = new Map<string, LinkMeta>();
  for (const t of tokens) {
    linkByToken.set(t.token, {
      pageType: "video",
      youtubeId: t.youtube_id,
      videoName: t.youtube_id
        ? (titleByYoutubeId.get(t.youtube_id) ?? null)
        : null,
      title: t.title ?? null,
      recipientName: t.recipient_name ?? null,
      createdAt: t.created_at,
      purchased: t.purchased ?? false,
      videoIds: [t.youtube_id],
    });
  }
  for (const b of bundles) {
    const ids = b.video_ids ?? [];
    const firstId = ids[0] ?? null;
    linkByToken.set(b.token, {
      pageType: "bundle",
      youtubeId: firstId,
      videoName: firstId ? (titleByYoutubeId.get(firstId) ?? null) : null,
      title: b.title ?? null,
      recipientName: b.recipient_name ?? null,
      createdAt: b.created_at,
      purchased: b.purchased ?? false,
      videoIds: ids,
    });
  }

  // Aggregate events per share token, and per (token, youtube_id) for the
  // per-video breakdown. Views are recorded per video (a view fires when the
  // visitor scrolls to each video in a bundle, not once on page load), so each
  // video in a bundle gets its own distinct view count.
  // IMPORTANT: the watched percentage is computed as completions ÷ UNIQUE
  // viewers (not ÷ total views), so a recipient refreshing the page adds to
  // the view count but cannot change the percentage. We track unique viewers
  // per token (and per token+video for the breakdown) for this purpose.
  const aggByToken = new Map<
    string,
    {
      views: number;
      buyClicks: number;
      learnMoreClicks: number;
      completions: number;
      visitors: Set<string>;
      // watch_pct of every completion session on this token (0..1). The
      // watched % is the average of these, so a partial watch lowers it and
      // a re-watch adds another data point.
      watchPcts: number[];
    }
  >();
  const aggByTokenVideo = new Map<
    string,
    Map<
      string,
      {
        views: number;
        buyClicks: number;
        learnMoreClicks: number;
        completions: number;
        visitors: Set<string>;
        watchPcts: number[];
      }
    >
  >();
  for (const e of events) {
    const tk = e.share_token;
    if (!tk) continue;
    const a = aggByToken.get(tk) ?? {
      views: 0,
      buyClicks: 0,
      learnMoreClicks: 0,
      completions: 0,
      visitors: new Set<string>(),
      watchPcts: [] as number[],
    };
    if (e.event_type === "view") {
      a.views += 1;
      if (e.visitor_id) a.visitors.add(e.visitor_id);
    } else if (e.event_type === "completion") {
      a.completions += 1;
      if (e.visitor_id) a.visitors.add(e.visitor_id);
      const pct =
        typeof e.watch_pct === "number" && e.watch_pct > 0 ? e.watch_pct : 1;
      a.watchPcts.push(pct);
    } else if (e.event_type === "learn_more") {
      a.learnMoreClicks += 1;
    } else {
      a.buyClicks += 1;
    }
    aggByToken.set(tk, a);

    // Per-video breakdown — views, buy clicks, learn-more clicks, and
    // completions all carry a youtube_id, so each video gets its own counts.
    if (e.youtube_id) {
      const byVid = aggByTokenVideo.get(tk) ?? new Map();
      const v = byVid.get(e.youtube_id) ?? {
        views: 0,
        buyClicks: 0,
        learnMoreClicks: 0,
        completions: 0,
        visitors: new Set<string>(),
        watchPcts: [] as number[],
      };
      if (e.event_type === "view") {
        v.views += 1;
        if (e.visitor_id) v.visitors.add(e.visitor_id);
      } else if (e.event_type === "completion") {
        v.completions += 1;
        if (e.visitor_id) v.visitors.add(e.visitor_id);
        if (typeof e.watch_pct === "number" && e.watch_pct > 0) {
          v.watchPcts.push(e.watch_pct);
        } else {
          v.watchPcts.push(1);
        }
      } else if (e.event_type === "learn_more") {
        v.learnMoreClicks += 1;
      } else {
        v.buyClicks += 1;
      }
      byVid.set(e.youtube_id, v);
      aggByTokenVideo.set(tk, byVid);
    }
  }

  const buildRow = (token: string): RepPageRow => {
    const meta = linkByToken.get(token);
    const a = aggByToken.get(token);
    const views = a?.views ?? 0;
    const buyClicks = a?.buyClicks ?? 0;
    const learnMoreClicks = a?.learnMoreClicks ?? 0;
    const completions = a?.completions ?? 0;
    const uniqueVisitors = a?.visitors.size ?? 0;

    // Per-video breakdown. Each video has its own distinct view count (a
    // view fires when the visitor scrolls to that video), plus its own buy
    // clicks, learn-more clicks, and completions. For single-video pages the
    // breakdown mirrors the row totals.
    const byVid = aggByTokenVideo.get(token);
    const videoIds =
      meta?.videoIds ?? (meta?.youtubeId ? [meta.youtubeId] : []);
    const videoBreakdown: BundleVideoStat[] = videoIds.map((id) => {
      const v = byVid?.get(id);
      const vViews = v?.views ?? 0;
      const vCompletions = v?.completions ?? 0;
      const vWatchPcts = v?.watchPcts ?? [];
      // Watched % represents the highest progress reached on this video across
      // viewing sessions (or 100% if completed), rather than averaging partial pause events.
      const vWatchedPct =
        vWatchPcts.length > 0 ? Math.round(Math.max(...vWatchPcts) * 100) : 0;
      return {
        youtubeId: id,
        videoName: titleByYoutubeId.get(id) ?? null,
        views: vViews,
        buyClicks: v?.buyClicks ?? 0,
        learnMoreClicks: v?.learnMoreClicks ?? 0,
        completions: vCompletions,
        watchedPct: vWatchedPct,
      };
    });

    const watchPcts = a?.watchPcts ?? [];
    // Watched % represents the highest progress reached on this link (up to 100%).
    const watchedPct =
      watchPcts.length > 0 ? Math.round(Math.max(...watchPcts) * 100) : 0;
    return {
      token,
      pageType: meta?.pageType ?? "video",
      youtubeId: meta?.youtubeId ?? null,
      videoName: meta?.videoName ?? null,
      title: meta?.title ?? null,
      recipientName: meta?.recipientName ?? null,
      views,
      buyClicks,
      learnMoreClicks,
      completions,
      purchased: meta?.purchased ?? false,
      uniqueVisitors,
      watchedPct,
      ctr: views > 0 ? Math.round((buyClicks / views) * 100) : 0,
      createdAt: meta?.createdAt ?? new Date().toISOString(),
      videoBreakdown,
    };
  };

  // Every link the rep has minted, with its stats (zero views included).
  const allRows = [
    ...tokens.map((t) => buildRow(t.token)),
    ...bundles.map((b) => buildRow(b.token)),
  ];

  const topPages = [...allRows].sort(
    (a, b) => b.views - a.views || b.buyClicks - a.buyClicks,
  );

  // Views + buy clicks over the last 14 days (by calendar day).
  const dayMap = new Map<string, { views: number; buyClicks: number }>();
  const today = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, { views: 0, buyClicks: 0 });
  }
  for (const e of events) {
    const key = e.occurred_at.slice(0, 10);
    const entry = dayMap.get(key);
    if (!entry) continue; // older than 14 days
    if (e.event_type === "view") entry.views += 1;
    else entry.buyClicks += 1;
  }
  const viewsOverTime = Array.from(dayMap.entries()).map(([date, v]) => ({
    date,
    views: v.views,
    buyClicks: v.buyClicks,
  }));

  const pageViews = events.filter((e) => e.event_type === "view").length;
  const buyClicks = events.filter((e) => e.event_type === "buy_click").length;
  const learnMoreClicks = events.filter(
    (e) => e.event_type === "learn_more",
  ).length;
  const completions = events.filter(
    (e) => e.event_type === "completion",
  ).length;
  const uniqueVisitors = new Set(
    events.filter((e) => e.visitor_id).map((e) => e.visitor_id),
  ).size;

  const totalLinks = allRows.length;
  const purchasedCount = allRows.filter((r) => r.purchased).length;

  return {
    totals: {
      singleShares: tokens.length,
      bundleShares: bundles.length,
      pageViews,
      buyClicks,
      learnMoreClicks,
      completions,
      uniqueVisitors,
      purchasedCount,
      totalLinks,
      conversionRate:
        totalLinks > 0 ? Math.round((purchasedCount / totalLinks) * 100) : 0,
      ctr: pageViews > 0 ? Math.round((buyClicks / pageViews) * 100) : 0,
    },
    topPages,
    viewsOverTime,
  };
}
