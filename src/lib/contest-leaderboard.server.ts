// Server-only data layer for the Holiday Sharing Contest leaderboard.
//
// Scoring reads the share-page analytics that are already recorded per rep on
// every public share page (share_page_events, attributed to the rep's user_id
// through their opaque share token):
//   - clicks = learn_more + buy_click events inside the contest window
//   - views  = view events inside the contest window
// Only Share Plus members (premium role or an active subscription) are ranked.
//
// Contest totals count ENGAGEMENT, not raw traffic: each prospect (the
// anonymous visitor id stored by the share pages) contributes at most one view
// and at most one click to a member's score — see contest-scoring.ts. The
// member's own "Videos Sent" stats still record every view and click.
//
// Uses the admin client (bypasses RLS) — only ever reached from a server
// function that has verified the caller. Two entry points:
//   - getContestLeaderboard()       → admin only, includes counts + emails
//   - getMemberContestLeaderboard() → any signed-in member, NAMES ONLY (no
//                                     counts, no emails) for the home-page card

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  CONTEST_START,
  CONTEST_END,
  contestDaysLeft,
  contestStatus,
  type ContestStatus,
} from "./contest-config";
import { scoreContestEvents } from "./contest-scoring";
import { LIVE_SUBSCRIPTION_STATUSES } from "./subscription-status";
import {
  toMemberLeaderboard,
  type MemberContestLeaderboard,
} from "./contest-member-view";

export type { MemberContestLeaderboard };

export type ContestLeaderRow = {
  userId: string;
  name: string;
  email: string | null;
  clicks: number;
  views: number;
};

export type ContestLeaderboard = {
  status: ContestStatus;
  startsAt: string;
  endsAt: string;
  daysLeft: number;
  clickLeaders: ContestLeaderRow[];
  viewLeaders: ContestLeaderRow[];
  totals: {
    clicks: number;
    views: number;
    participants: number;
  };
};

const TOP_N = 5;

export async function getContestLeaderboard(): Promise<ContestLeaderboard> {
  const admin = supabaseAdmin;
  const status = contestStatus();
  const daysLeft = contestDaysLeft();

  // Share Plus members only: the premium role (paid or promotion grant) or a
  // live subscription (active, trialing, or past_due while Stripe retries).
  const [rolesRes, subsRes] = await Promise.all([
    admin.from("user_roles").select("user_id").eq("role", "premium"),
    admin
      .from("premium_subscriptions")
      .select("user_id, status")
      .in("status", [...LIVE_SUBSCRIPTION_STATUSES]),
  ]);

  const premiumIds = new Set<string>();
  for (const r of (rolesRes.data ?? []) as { user_id: string }[]) {
    premiumIds.add(r.user_id);
  }
  for (const r of (subsRes.data ?? []) as { user_id: string }[]) {
    premiumIds.add(r.user_id);
  }

  // Every share-page event inside the contest window, oldest first so the
  // first view / first click per prospect is the one that scores.
  const { data: eventRows } = await admin
    .from("share_page_events")
    .select("user_id, visitor_id, event_type, occurred_at")
    .gte("occurred_at", CONTEST_START)
    .lt("occurred_at", CONTEST_END)
    .order("occurred_at", { ascending: true })
    .limit(100000);

  const scores = scoreContestEvents(
    (eventRows ?? []) as {
      user_id: string;
      visitor_id: string | null;
      event_type: string;
    }[],
    premiumIds,
  );

  const all = Array.from(scores.entries()).map(([userId, v]) => ({
    userId,
    clicks: v.clicks,
    views: v.views,
  }));

  const clickTop = all
    .filter((r) => r.clicks > 0)
    .sort((a, b) => b.clicks - a.clicks || b.views - a.views)
    .slice(0, TOP_N);

  const viewTop = all
    .filter((r) => r.views > 0)
    .sort((a, b) => b.views - a.views || b.clicks - a.clicks)
    .slice(0, TOP_N);

  // Resolve display names + emails for the ranked members only.
  const rankedIds = Array.from(
    new Set([...clickTop, ...viewTop].map((r) => r.userId)),
  );

  const profileById = new Map<
    string,
    { first_name: string | null; last_name: string | null }
  >();
  const emailById = new Map<string, string | null>();

  if (rankedIds.length > 0) {
    const { data: profileRows } = await admin
      .from("profiles")
      .select("id, first_name, last_name")
      .in("id", rankedIds);
    for (const p of (profileRows ?? []) as {
      id: string;
      first_name: string | null;
      last_name: string | null;
    }[]) {
      profileById.set(p.id, {
        first_name: p.first_name,
        last_name: p.last_name,
      });
    }

    await Promise.all(
      rankedIds.map(async (id) => {
        try {
          const res = await admin.auth.admin.getUserById(id);
          emailById.set(id, res.data?.user?.email ?? null);
        } catch {
          emailById.set(id, null);
        }
      }),
    );
  }

  const decorate = (
    rows: { userId: string; clicks: number; views: number }[],
  ): ContestLeaderRow[] =>
    rows.map((r) => {
      const p = profileById.get(r.userId);
      const name = `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.trim();
      const email = emailById.get(r.userId) ?? null;
      return {
        userId: r.userId,
        name: name || email || "Member",
        email,
        clicks: r.clicks,
        views: r.views,
      };
    });

  return {
    status,
    startsAt: CONTEST_START,
    endsAt: CONTEST_END,
    daysLeft,
    clickLeaders: decorate(clickTop),
    viewLeaders: decorate(viewTop),
    totals: {
      clicks: all.reduce((sum, r) => sum + r.clicks, 0),
      views: all.reduce((sum, r) => sum + r.views, 0),
      participants: all.filter((r) => r.clicks > 0 || r.views > 0).length,
    },
  };
}

// Member-facing shape: the same ranked names, but never the counts or emails.
// The stripping itself lives in contest-member-view.ts (pure + unit tested).
export async function getMemberContestLeaderboard(): Promise<MemberContestLeaderboard> {
  const board = await getContestLeaderboard();
  return toMemberLeaderboard(board);
}
