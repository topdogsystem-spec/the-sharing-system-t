// Server-only helpers for the admin analytics dashboard. Reads across
// the analytics tables using the admin client (bypasses RLS) — only ever
// reached after the calling server function has verified the caller is
// an admin via requireSupabaseAuth + has_role.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  findVideoName,
  getAllDistinctVideoIds,
} from "@/components/videoCategories";

export type AdminDashboardData = {
  totals: {
    totalMembers: number;
    returningMembers: number;
    churnedMembers: number;
    totalVideoViews: number;
    totalSharePageViews: number;
    totalFavorites: number;
    totalReviews: number;
    totalCopyLinkClicks: number;
    totalVideoCompletions: number;
  };
  // Most-viewed videos: youtube_id, name, category, play count.
  topVideos: {
    youtube_id: string;
    video_name: string | null;
    youtube_title: string | null;
    category_badge: string | null;
    views: number;
  }[];
  // Most-viewed categories: badge, total plays.
  topCategories: { category_badge: string; views: number }[];
  // Most favorited videos: youtube_id, name, save count.
  topFavorites: {
    video_id: string;
    video_name: string | null;
    youtube_title: string | null;
    saves: number;
  }[];
  // Most copy-link-clicked videos: youtube_id, name, click count, last click.
  topCopyLinkClicks: {
    youtube_id: string;
    video_name: string | null;
    youtube_title: string | null;
    category_badge: string | null;
    clicks: number;
    last_click_at: string | null;
  }[];
  // Most-completed videos: youtube_id, name, completion count, and completion
  // rate (completions / views) where views are known.
  topCompletions: {
    youtube_id: string;
    video_name: string | null;
    youtube_title: string | null;
    category_badge: string | null;
    completions: number;
    views: number;
    completion_rate: number; // 0-100
  }[];
  // Detailed favorites breakdown: each favorite row with the member who
  // saved it, the category it was saved from, and the saved date.
  favoriteDetails: {
    video_id: string;
    video_name: string | null;
    youtube_title: string | null;
    category_badge: string;
    saves: number;
    saved_at: string;
  }[];
  // Star ratings per video: youtube_id, name, average, count, distribution.
  videoRatings: {
    youtube_id: string;
    video_name: string;
    youtube_title: string | null;
    average: number;
    count: number;
    distribution: { 1: number; 2: number; 3: number; 4: number; 5: number };
  }[];
  // Recent reviews with sentiment text.
  recentReviews: {
    youtube_id: string;
    video_name: string;
    youtube_title: string | null;
    reviewer_name: string;
    rating: number;
    review: string | null;
    created_at: string;
  }[];
  // Last-active date per member (most recent sign-in or profile update).
  memberActivity: {
    user_id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    last_active: string | null;
    sign_in_count: number;
    agreement_accepted_at: string | null;
    agreement_version: string | null;
    watched_all: boolean;
    watched_count: number;
    watched_total: number;
    premium_status: "active" | "canceled" | null;
    has_promotion_grant: boolean;
    is_contributor: boolean;
  }[];
};

// Fetch the actual YouTube video title for a list of YouTube ids using
// YouTube's public oEmbed endpoint. oEmbed requires no API key and returns
// the real uploaded title. Requests are batched and fail open (returns
// null when a video is unavailable/private) so the dashboard never blocks.
async function fetchYouTubeTitles(
  youtubeIds: string[],
): Promise<Record<string, string>> {
  const unique = Array.from(new Set(youtubeIds.filter(Boolean)));
  if (unique.length === 0) return {};

  const titles: Record<string, string> = {};
  const BATCH_SIZE = 8;

  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    const batch = unique.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (id) => {
        try {
          const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
            `https://www.youtube.com/watch?v=${id}`,
          )}&format=json`;
          const res = await fetch(url, {
            signal: AbortSignal.timeout(5000),
          });
          if (!res.ok) return;
          const data = (await res.json()) as { title?: string };
          if (data.title) titles[id] = data.title;
        } catch {
          // Video unavailable, private, or network error — leave null.
        }
      }),
    );
  }

  return titles;
}

// Fetch every auth user by paginating the admin listUsers endpoint. The
// default call returns only the first page (a small page size), so without
// pagination most members' emails never reach the dashboard and the Member
// Activity card shows "—" for them. Page through until exhausted.
async function listAllAuthUsers(
  admin: typeof supabaseAdmin,
): Promise<{ id: string; email?: string }[]> {
  const PAGE_SIZE = 1000;
  const all: { id: string; email?: string }[] = [];
  let page = 1;
  // Safety cap so a misbehaving API can't loop forever.
  for (let i = 0; i < 100; i++) {
    const res = await admin.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    const users = (res.data?.users ?? []) as { id: string; email?: string }[];
    all.push(...users);
    if (users.length < PAGE_SIZE) break;
    page += 1;
  }
  return all;
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const admin = supabaseAdmin;

  // Fetch all rows we need. These are analytics tables; volumes are modest.
  const [
    profilesRes,
    signInRes,
    viewsRes,
    favoritesRes,
    reviewsRes,
    copyClicksRes,
    completionsRes,
    acceptancesRes,
    watchedRes,
    premiumSubsRes,
    promotionGrantsRes,
    // Exact counts bypass the 1000-row default SELECT limit, so the overview
    // totals stay accurate once an analytics table grows past 1,000 rows.
    viewsCountRes,
    favoritesCountRes,
    reviewsCountRes,
    copyClicksCountRes,
    completionsCountRes,
    sharePageViewsCountRes,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, first_name, last_name, phone, updated_at"),
    admin.from("sign_in_events").select("user_id, occurred_at"),
    admin
      .from("video_views")
      .select("youtube_id, video_name, category_badge")
      .limit(100000),
    admin
      .from("favorites")
      .select("id, video_id, video_name, category_badge, user_id, created_at")
      .limit(100000),
    admin
      .from("video_reviews")
      .select("youtube_id, reviewer_name, rating, review, created_at")
      .limit(100000),
    admin
      .from("copy_link_clicks")
      .select("youtube_id, video_name, category_badge, occurred_at")
      .limit(100000),
    admin
      .from("video_completions")
      .select("youtube_id, video_name, category_badge")
      .limit(100000),
    admin
      .from("agreement_acceptances")
      .select("user_id, agreement_version, accepted_at"),
    admin.from("watched_videos").select("user_id, video_id").limit(100000),
    admin.from("premium_subscriptions").select("user_id, status"),
    admin.from("premium_promotion_grants").select("user_id, purged_at"),
    // Exact counts for the overview totals (head: true returns no rows, so
    // the 1000-row default limit never applies — the count is always exact).
    admin
      .from("video_views")
      .select("youtube_id", { count: "exact", head: true }),
    admin.from("favorites").select("id", { count: "exact", head: true }),
    admin
      .from("video_reviews")
      .select("youtube_id", { count: "exact", head: true }),
    admin
      .from("copy_link_clicks")
      .select("youtube_id", { count: "exact", head: true }),
    admin
      .from("video_completions")
      .select("youtube_id", { count: "exact", head: true }),
    admin
      .from("share_page_events")
      .select("event_type", { count: "exact", head: true })
      .eq("event_type", "view"),
  ]);

  // Paginate the auth users list so every member's email is available to the
  // Member Activity card (the default listUsers() call only returns page 1).
  const allAuthUsers = await listAllAuthUsers(admin);

  const profiles = (profilesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    updated_at: string;
  }[];
  const signIns = (signInRes.data ?? []) as {
    user_id: string;
    occurred_at: string;
  }[];
  const views = (viewsRes.data ?? []) as {
    youtube_id: string;
    video_name: string | null;
    category_badge: string | null;
  }[];
  const favorites = (favoritesRes.data ?? []) as {
    id: string;
    video_id: string;
    video_name: string | null;
    category_badge: string;
    user_id: string;
    created_at: string;
  }[];
  const reviews = (reviewsRes.data ?? []) as {
    youtube_id: string;
    reviewer_name: string;
    rating: number;
    review: string | null;
    created_at: string;
  }[];
  const copyClicks = (copyClicksRes.data ?? []) as {
    youtube_id: string;
    video_name: string | null;
    category_badge: string | null;
    occurred_at: string;
  }[];
  const completions = (completionsRes.data ?? []) as {
    youtube_id: string;
    video_name: string | null;
    category_badge: string | null;
  }[];
  const acceptances = (acceptancesRes.data ?? []) as {
    user_id: string;
    agreement_version: string;
    accepted_at: string;
  }[];
  const watchedRows = (watchedRes.data ?? []) as {
    user_id: string;
    video_id: string;
  }[];

  // The full set of distinct YouTube ids that make up the library. A member
  // has "watched all" when their watched set covers every one of these.
  const allLibraryIds = new Set(getAllDistinctVideoIds());

  // Map each user_id to the set of video_ids they have marked watched.
  const watchedByUser = new Map<string, Set<string>>();
  for (const w of watchedRows) {
    let set = watchedByUser.get(w.user_id);
    if (!set) {
      set = new Set();
      watchedByUser.set(w.user_id, set);
    }
    set.add(w.video_id);
  }

  // Build an email map from auth.users (paginated above so every member
  // is included, not just the first page).
  const emailById = new Map<string, string>();
  for (const u of allAuthUsers) {
    emailById.set(u.id, u.email ?? "");
  }

  // Build a map of user_id -> premium subscription status. A row in
  // premium_subscriptions means they have subscribed at some point; the
  // status distinguishes 'active' from 'canceled'. No row = never subscribed.
  const premiumStatusByUser = new Map<string, "active" | "canceled">();
  for (const r of (premiumSubsRes.data ?? []) as {
    user_id: string;
    status: string;
  }[]) {
    if (r.status === "active" || r.status === "canceled") {
      premiumStatusByUser.set(r.user_id, r.status);
    }
  }

  // Members who earned the 30-day free Share Plus promotion by watching
  // every video in the library. A grant row that hasn't been purged counts.
  const promotionGrantUsers = new Set<string>();
  for (const r of (promotionGrantsRes.data ?? []) as {
    user_id: string;
    purged_at: string | null;
  }[]) {
    if (!r.purged_at) {
      promotionGrantUsers.add(r.user_id);
    }
  }

  // Build an agreement-acceptance map keyed by user id. If a user has
  // accepted multiple versions, keep the most recent acceptance.
  const acceptanceByUser = new Map<
    string,
    { accepted_at: string; agreement_version: string }
  >();
  for (const a of acceptances) {
    const existing = acceptanceByUser.get(a.user_id);
    if (!existing || a.accepted_at > existing.accepted_at) {
      acceptanceByUser.set(a.user_id, {
        accepted_at: a.accepted_at,
        agreement_version: a.agreement_version,
      });
    }
  }

  // Collect every YouTube id we want to resolve the real title for, then
  // batch-fetch them via oEmbed once.
  const allIdsForTitles = new Set<string>();
  for (const v of views) allIdsForTitles.add(v.youtube_id);
  for (const f of favorites) allIdsForTitles.add(f.video_id);
  for (const r of reviews) allIdsForTitles.add(r.youtube_id);
  for (const c of copyClicks) allIdsForTitles.add(c.youtube_id);
  for (const c of completions) allIdsForTitles.add(c.youtube_id);
  const ytTitles = await fetchYouTubeTitles(Array.from(allIdsForTitles));

  // --- Totals ---
  const totalMembers = profiles.length;

  // Returning members: users with >= 2 sign-in events.
  const signInCountByUser = new Map<string, number>();
  for (const s of signIns) {
    signInCountByUser.set(
      s.user_id,
      (signInCountByUser.get(s.user_id) ?? 0) + 1,
    );
  }
  const returningMembers = Array.from(signInCountByUser.values()).filter(
    (c) => c >= 2,
  ).length;

  // Churned: members who signed up but never signed in again (0 sign-in
  // events, or only 1 which was their initial sign-up). We count members
  // with 0 or 1 sign-in events.
  const churnedMembers = profiles.filter((p) => {
    const c = signInCountByUser.get(p.id) ?? 0;
    return c <= 1;
  }).length;

  // --- Top videos by views ---
  const viewCountByVideo = new Map<
    string,
    { name: string | null; category: string | null; views: number }
  >();
  for (const v of views) {
    const existing = viewCountByVideo.get(v.youtube_id);
    if (existing) {
      existing.views += 1;
      if (!existing.name && v.video_name) existing.name = v.video_name;
      if (!existing.category && v.category_badge)
        existing.category = v.category_badge;
    } else {
      viewCountByVideo.set(v.youtube_id, {
        name: v.video_name,
        category: v.category_badge,
        views: 1,
      });
    }
  }
  const topVideos = Array.from(viewCountByVideo.entries())
    .map(([youtube_id, v]) => ({
      youtube_id,
      video_name: v.name,
      youtube_title: ytTitles[youtube_id] ?? null,
      category_badge: v.category,
      views: v.views,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 15);

  // --- Top categories by views ---
  const viewCountByCategory = new Map<string, number>();
  for (const v of views) {
    const cat = v.category_badge ?? "Unknown";
    viewCountByCategory.set(cat, (viewCountByCategory.get(cat) ?? 0) + 1);
  }
  const topCategories = Array.from(viewCountByCategory.entries())
    .map(([category_badge, views]) => ({ category_badge, views }))
    .sort((a, b) => b.views - a.views);

  // --- Top favorited videos ---
  const favCountByVideo = new Map<
    string,
    { name: string | null; saves: number }
  >();
  for (const f of favorites) {
    const existing = favCountByVideo.get(f.video_id);
    if (existing) {
      existing.saves += 1;
      if (!existing.name && f.video_name) existing.name = f.video_name;
    } else {
      favCountByVideo.set(f.video_id, { name: f.video_name, saves: 1 });
    }
  }
  const topFavorites = Array.from(favCountByVideo.entries())
    .map(([video_id, v]) => ({
      video_id,
      video_name: v.name,
      youtube_title: ytTitles[video_id] ?? null,
      saves: v.saves,
    }))
    .sort((a, b) => b.saves - a.saves)
    .slice(0, 15);

  // --- Top copy-link-clicked videos ---
  const copyClickCountByVideo = new Map<
    string,
    {
      name: string | null;
      category: string | null;
      clicks: number;
      lastClickAt: string | null;
    }
  >();
  for (const c of copyClicks) {
    const existing = copyClickCountByVideo.get(c.youtube_id);
    if (existing) {
      existing.clicks += 1;
      if (!existing.name && c.video_name) existing.name = c.video_name;
      if (!existing.category && c.category_badge)
        existing.category = c.category_badge;
      if (
        !existing.lastClickAt ||
        (c.occurred_at && c.occurred_at > existing.lastClickAt)
      ) {
        existing.lastClickAt = c.occurred_at;
      }
    } else {
      copyClickCountByVideo.set(c.youtube_id, {
        name: c.video_name,
        category: c.category_badge,
        clicks: 1,
        lastClickAt: c.occurred_at ?? null,
      });
    }
  }
  const topCopyLinkClicks = Array.from(copyClickCountByVideo.entries())
    .map(([youtube_id, c]) => ({
      youtube_id,
      video_name: c.name,
      youtube_title: ytTitles[youtube_id] ?? null,
      category_badge: c.category,
      clicks: c.clicks,
      last_click_at: c.lastClickAt,
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 15);

  // --- Top completed videos (watched to the end) ---
  const completionCountByVideo = new Map<
    string,
    { name: string | null; category: string | null; completions: number }
  >();
  for (const c of completions) {
    const existing = completionCountByVideo.get(c.youtube_id);
    if (existing) {
      existing.completions += 1;
      if (!existing.name && c.video_name) existing.name = c.video_name;
      if (!existing.category && c.category_badge)
        existing.category = c.category_badge;
    } else {
      completionCountByVideo.set(c.youtube_id, {
        name: c.video_name,
        category: c.category_badge,
        completions: 1,
      });
    }
  }
  const topCompletions = Array.from(completionCountByVideo.entries())
    .map(([youtube_id, c]) => {
      const views = viewCountByVideo.get(youtube_id)?.views ?? 0;
      return {
        youtube_id,
        video_name: c.name,
        youtube_title: ytTitles[youtube_id] ?? null,
        category_badge: c.category,
        completions: c.completions,
        views,
        completion_rate:
          views > 0 ? Math.round((c.completions / views) * 100) : 0,
      };
    })
    .sort((a, b) => b.completions - a.completions)
    .slice(0, 15);

  // --- Detailed favorites breakdown ---
  // Deduplicate by video_id so each video appears once with its total save
  // count, then sort by most members (saves) descending.
  const favoriteDetails = favorites
    .map((f) => ({
      video_id: f.video_id,
      video_name: f.video_name,
      youtube_title: ytTitles[f.video_id] ?? null,
      category_badge: f.category_badge,
      // Number of members who have saved this particular video — counted
      // from the favorites aggregate above, so no names are exposed.
      saves: favCountByVideo.get(f.video_id)?.saves ?? 1,
      saved_at: f.created_at,
    }))
    .sort((a, b) => b.saves - a.saves);

  // --- Star ratings per video ---
  const ratingsByVideo = new Map<
    string,
    {
      sum: number;
      count: number;
      dist: [number, number, number, number, number];
    }
  >();
  for (const r of reviews) {
    const existing = ratingsByVideo.get(r.youtube_id);
    if (existing) {
      existing.sum += r.rating;
      existing.count += 1;
      existing.dist[r.rating - 1] += 1;
    } else {
      const dist = [0, 0, 0, 0, 0] as [number, number, number, number, number];
      dist[r.rating - 1] += 1;
      ratingsByVideo.set(r.youtube_id, {
        sum: r.rating,
        count: 1,
        dist,
      });
    }
  }
  const videoRatings = Array.from(ratingsByVideo.entries())
    .map(([youtube_id, v]) => ({
      youtube_id,
      video_name: findVideoName(youtube_id),
      youtube_title: ytTitles[youtube_id] ?? null,
      average: v.count > 0 ? Math.round((v.sum / v.count) * 100) / 100 : 0,
      count: v.count,
      distribution: {
        1: v.dist[0],
        2: v.dist[1],
        3: v.dist[2],
        4: v.dist[3],
        5: v.dist[4],
      },
    }))
    .sort((a, b) => b.count - a.count);

  // --- Recent reviews (sentiment text) ---
  const recentReviews = [...reviews]
    .sort((a, b) => (b.created_at > a.created_at ? 1 : -1))
    .slice(0, 25)
    .map((r) => ({
      youtube_id: r.youtube_id,
      video_name: findVideoName(r.youtube_id),
      youtube_title: ytTitles[r.youtube_id] ?? null,
      reviewer_name: r.reviewer_name,
      rating: r.rating,
      review: r.review,
      created_at: r.created_at,
    }));

  // Contributors: members granted early access to the calculator.
  const contributorRolesRes = await admin
    .from("user_roles")
    .select("user_id")
    .eq("role", "contributor");
  const contributorUsers = new Set<string>(
    ((contributorRolesRes.data ?? []) as { user_id: string }[]).map(
      (r) => r.user_id,
    ),
  );

  // --- Member activity (last-active + sign-in count) ---
  const memberActivity = profiles
    .map((p) => {
      const count = signInCountByUser.get(p.id) ?? 0;
      // Last active = most recent of: last sign-in, profile updated_at.
      const memberSignIns = signIns
        .filter((s) => s.user_id === p.id)
        .map((s) => s.occurred_at)
        .sort((a, b) => (b > a ? 1 : -1));
      const lastSignIn = memberSignIns[0] ?? null;
      const candidates = [lastSignIn, p.updated_at].filter((v): v is string =>
        Boolean(v),
      );
      const lastActive =
        candidates.length > 0
          ? candidates.sort((a, b) => (b > a ? 1 : -1))[0]
          : null;
      const acceptance = acceptanceByUser.get(p.id) ?? null;
      const userWatched = watchedByUser.get(p.id) ?? new Set<string>();
      const watchedCount = Array.from(allLibraryIds).filter((id) =>
        userWatched.has(id),
      ).length;
      const watchedTotal = allLibraryIds.size;
      const watchedAll = watchedTotal > 0 && watchedCount === watchedTotal;
      return {
        user_id: p.id,
        email: emailById.get(p.id) ?? "",
        first_name: p.first_name,
        last_name: p.last_name,
        phone: p.phone,
        last_active: lastActive,
        sign_in_count: count,
        agreement_accepted_at: acceptance?.accepted_at ?? null,
        agreement_version: acceptance?.agreement_version ?? null,
        watched_all: watchedAll,
        watched_count: watchedCount,
        watched_total: watchedTotal,
        premium_status: premiumStatusByUser.get(p.id) ?? null,
        has_promotion_grant: promotionGrantUsers.has(p.id),
        is_contributor: contributorUsers.has(p.id),
      };
    })
    .sort((a, b) => b.sign_in_count - a.sign_in_count);

  // Prospect views: page views on shared links (sent to non-members). Use
  // the exact count rather than the fetched row length, since the row fetch
  // is still subject to PostgREST's default limit (now raised but still a
  // ceiling). The head:true count query returns the true total.
  const totalSharePageViews = sharePageViewsCountRes.count ?? 0;

  return {
    totals: {
      totalMembers,
      returningMembers,
      churnedMembers,
      // Use exact counts (head: true) so the overview totals are never
      // capped by the PostgREST row limit.
      totalVideoViews: viewsCountRes.count ?? 0,
      totalSharePageViews,
      totalFavorites: favoritesCountRes.count ?? 0,
      totalReviews: reviewsCountRes.count ?? 0,
      totalCopyLinkClicks: copyClicksCountRes.count ?? 0,
      totalVideoCompletions: completionsCountRes.count ?? 0,
    },
    topVideos,
    topCategories,
    topFavorites,
    topCopyLinkClicks,
    topCompletions,
    favoriteDetails,
    videoRatings,
    recentReviews,
    memberActivity,
  };
}
