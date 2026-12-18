import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Trophy,
  MousePointerClick,
  Eye,
  Loader2,
  CalendarDays,
  Gift,
} from "lucide-react";

import { memberGetContestLeaderboard } from "@/lib/contest-leaderboard.functions";
import type { MemberContestLeaderboard } from "@/lib/contest-member-view";
import {
  CONTEST_CLICK_PRIZE,
  CONTEST_DATE_LABEL,
  CONTEST_NAME,
  CONTEST_VIEW_PRIZE,
} from "@/lib/contest-config";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Member-facing twin of the admin "Holiday Sharing Contest — Top Performers" card.
// Same two segments and the same ranked names, but NO counts: members only see
// who currently sits in the top 5, plus the prize for each segment. The server
// function behind it returns names only (never counts or emails).

const STATUS_BADGE: Record<
  MemberContestLeaderboard["status"],
  { label: string; className: string }
> = {
  upcoming: {
    label: "Starts Dec 17",
    className: "border border-primary/30 bg-primary/5 text-primary",
  },
  live: {
    label: "Live",
    className: "bg-primary text-primary-foreground",
  },
  ended: {
    label: "Final results",
    className: "border border-border bg-muted text-muted-foreground",
  },
};

function PrizePill({ amount }: { amount: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
      <Gift className="h-3 w-3" />${amount} gift card
    </span>
  );
}

function LeaderNames({
  names,
  emptyText,
}: {
  names: string[];
  emptyText: string;
}) {
  if (names.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        {emptyText}
      </p>
    );
  }
  return (
    <ol className="space-y-1.5">
      {names.map((name, i) => (
        <li
          key={`${name}-${i}`}
          className="flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2"
        >
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
              i === 0
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {i + 1}
          </span>
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{name}</p>
        </li>
      ))}
    </ol>
  );
}

export function MemberContestLeaderboardCard() {
  const fetchBoard = useServerFn(memberGetContestLeaderboard);
  const [board, setBoard] = useState<MemberContestLeaderboard | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await fetchBoard();
        if (active) setBoard(result);
      } catch {
        // Non-blocking — the library still works without the leaderboard.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <Card className="border-border/60">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!board) return null;

  const badge = STATUS_BADGE[board.status];

  return (
    <Card className="border-border/60">
      <CardHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 font-heading text-lg">
              <Trophy className="h-5 w-5 text-primary" />
              {CONTEST_NAME} — Top Performers
            </CardTitle>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" />
              {CONTEST_DATE_LABEL}
              <span className="mx-1 opacity-40">·</span>
              Share Plus members only
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${badge.className}`}
            >
              {badge.label}
            </span>
            {board.status === "live" && (
              <span className="text-xs font-medium text-muted-foreground">
                {board.daysLeft} day{board.daysLeft === 1 ? "" : "s"} left
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-6 md:grid-cols-2">
          <section>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <MousePointerClick className="h-3.5 w-3.5" />
                Most clicks (Learn More + Shop Now)
              </h3>
              <PrizePill amount={CONTEST_CLICK_PRIZE} />
            </div>
            <LeaderNames
              names={board.clickLeaders.map((r) => r.name)}
              emptyText="No clicks recorded yet."
            />
          </section>
          <section>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Eye className="h-3.5 w-3.5" />
                Most page views
              </h3>
              <PrizePill amount={CONTEST_VIEW_PRIZE} />
            </div>
            <LeaderNames
              names={board.viewLeaders.map((r) => r.name)}
              emptyText="No page views recorded yet."
            />
          </section>
        </div>
        <p className="mt-4 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
          {board.status === "upcoming" ? (
            <>
              Scoring starts Dec 17 — clicks and page views recorded before then
              don&apos;t count toward the contest.
            </>
          ) : (
            <>
              Every <span className="font-medium">Learn More</span> and{" "}
              <span className="font-medium">Shop Now</span> click and every page
              view on the links you share counts toward your score. Each
              prospect counts once per segment — only their first view and first
              click score.
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}
