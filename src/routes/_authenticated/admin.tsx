import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Share2,
  Users,
  TrendingUp,
  UserMinus,
  Eye,
  Heart,
  Star,
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Loader2,
  Activity,
  Link2,
} from "lucide-react";
import { toast } from "sonner";

import { useServerFn } from "@tanstack/react-start";
import { getDashboard } from "@/lib/admin.functions";
import type { AdminDashboardData } from "@/lib/admin.server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StarDisplay } from "@/components/StarRating";
import { ExternalLink } from "lucide-react";

// Resolve a display label for a video: prefer the real YouTube title, then
// the library name, then fall back to the raw id.
const videoLabel = (
  videoName?: string | null,
  youtubeTitle?: string | null,
  rawId?: string | null,
) => youtubeTitle || videoName || rawId || "Unknown video";

// Small inline link to the actual YouTube video for the detailed lists.
function YouTubeLink({ id }: { id: string }) {
  return (
    <a
      href={`https://www.youtube.com/watch?v=${id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-muted-foreground/60 transition-colors hover:text-primary"
      aria-label="Open on YouTube"
    >
      <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin Dashboard — The Sharing System" },
      {
        name: "description",
        content: "Member analytics and engagement dashboard for admins.",
      },
      {
        property: "og:title",
        content: "Admin Dashboard — The Sharing System",
      },
      {
        property: "og:description",
        content: "Member analytics and engagement dashboard for admins.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminDashboardPage,
});

function AdminDashboardPage() {
  const fetchDashboard = useServerFn(getDashboard);
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await fetchDashboard();
        if (active) setData(result);
      } catch (err) {
        if (active) {
          const message =
            err instanceof Error ? err.message : "Failed to load dashboard.";
          setError(message);
          if (message.includes("Forbidden") || message.includes("admin")) {
            toast.error("You don't have admin access to view this page.");
          }
        }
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
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <ShieldAlert className="h-12 w-12 text-destructive" />
        <h1 className="font-heading text-2xl font-bold">Access restricted</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          {error.includes("Forbidden") || error.includes("admin")
            ? "This dashboard is only available to admins. If you believe this is an error, contact the site owner."
            : error}
        </p>
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to video library
          </Link>
        </Button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="min-h-screen bg-background font-sans">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Share2 className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-heading text-lg font-bold tracking-tight">
              Admin Dashboard
            </span>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to library
            </Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-4 py-8">
        {/* Totals */}
        <section className="mb-10">
          <h2 className="mb-4 font-heading text-xl font-bold">Overview</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-7">
            <StatCard
              icon={<Users className="h-5 w-5" />}
              label="Total members"
              value={data.totals.totalMembers}
            />
            <StatCard
              icon={<TrendingUp className="h-5 w-5" />}
              label="Returning members"
              value={data.totals.returningMembers}
            />
            <StatCard
              icon={<UserMinus className="h-5 w-5" />}
              label="Churned / inactive"
              value={data.totals.churnedMembers}
              hint="Signed up but never returned"
            />
            <StatCard
              icon={<Eye className="h-5 w-5" />}
              label="Total video views"
              value={data.totals.totalVideoViews}
            />
            <StatCard
              icon={<Heart className="h-5 w-5" />}
              label="Total favorites"
              value={data.totals.totalFavorites}
            />
            <StatCard
              icon={<Star className="h-5 w-5" />}
              label="Total reviews"
              value={data.totals.totalReviews}
            />
            <StatCard
              icon={<Link2 className="h-5 w-5" />}
              label="Copy link clicks"
              value={data.totals.totalCopyLinkClicks}
            />
          </div>
        </section>

        {/* Top videos + top categories */}
        <div className="mb-10 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Most-viewed videos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.topVideos.length === 0 ? (
                <EmptyState text="No video views recorded yet." />
              ) : (
                <ol className="space-y-2">
                  {data.topVideos.map((v, i) => (
                    <li
                      key={v.youtube_id}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {videoLabel(
                            v.video_name,
                            v.youtube_title,
                            v.youtube_id,
                          )}
                        </p>
                        {v.youtube_title &&
                          v.video_name &&
                          v.youtube_title !== v.video_name && (
                            <p className="truncate text-xs text-muted-foreground">
                              {v.video_name}
                            </p>
                          )}
                        {v.category_badge && (
                          <p className="text-xs text-muted-foreground">
                            {v.category_badge}
                          </p>
                        )}
                      </div>
                      <YouTubeLink id={v.youtube_id} />
                      <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                        {v.views} {v.views === 1 ? "view" : "views"}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Most-viewed categories
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.topCategories.length === 0 ? (
                <EmptyState text="No category views recorded yet." />
              ) : (
                <ol className="space-y-2">
                  {data.topCategories.map((c, i) => (
                    <li
                      key={c.category_badge}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <span className="flex-1 font-medium">
                        {c.category_badge}
                      </span>
                      <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                        {c.views} {c.views === 1 ? "view" : "views"}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Top favorited + ratings */}
        <div className="mb-10 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Most favorited videos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.topFavorites.length === 0 ? (
                <EmptyState text="No favorites saved yet." />
              ) : (
                <ol className="space-y-2">
                  {data.topFavorites.map((f, i) => (
                    <li
                      key={f.video_id}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {videoLabel(
                            f.video_name,
                            f.youtube_title,
                            f.video_id,
                          )}
                        </p>
                        {f.youtube_title &&
                          f.video_name &&
                          f.youtube_title !== f.video_name && (
                            <p className="truncate text-xs text-muted-foreground">
                              {f.video_name}
                            </p>
                          )}
                      </div>
                      <YouTubeLink id={f.video_id} />
                      <span className="shrink-0 rounded-full bg-youtube/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-youtube">
                        {f.saves} {f.saves === 1 ? "save" : "saves"}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Star ratings per video
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.videoRatings.length === 0 ? (
                <EmptyState text="No ratings submitted yet." />
              ) : (
                <ol className="space-y-3">
                  {data.videoRatings.slice(0, 10).map((r) => (
                    <li
                      key={r.youtube_id}
                      className="flex items-center gap-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {videoLabel(
                            r.video_name,
                            r.youtube_title,
                            r.youtube_id,
                          )}
                        </p>
                        {r.youtube_title &&
                          r.video_name &&
                          r.youtube_title !== r.video_name && (
                            <p className="truncate text-xs text-muted-foreground">
                              {r.video_name}
                            </p>
                          )}
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <StarDisplay value={r.average} size={12} />
                          <span className="text-xs text-muted-foreground">
                            {r.average} · {r.count}{" "}
                            {r.count === 1 ? "review" : "reviews"}
                          </span>
                        </div>
                      </div>
                      <YouTubeLink id={r.youtube_id} />
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Copy link clicks */}
        <section className="mb-10">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Copy link clicks
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.topCopyLinkClicks.length === 0 ? (
                <EmptyState text="No copy link clicks recorded yet." />
              ) : (
                <ol className="space-y-2">
                  {data.topCopyLinkClicks.map((c, i) => (
                    <li
                      key={c.youtube_id}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {videoLabel(
                            c.video_name,
                            c.youtube_title,
                            c.youtube_id,
                          )}
                        </p>
                        {c.youtube_title &&
                          c.video_name &&
                          c.youtube_title !== c.video_name && (
                            <p className="truncate text-xs text-muted-foreground">
                              {c.video_name}
                            </p>
                          )}
                        {c.category_badge && (
                          <p className="text-xs text-muted-foreground">
                            {c.category_badge}
                          </p>
                        )}
                      </div>
                      <YouTubeLink id={c.youtube_id} />
                      <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                        {c.clicks} {c.clicks === 1 ? "click" : "clicks"}
                      </span>
                      {c.last_click_at && (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {new Date(c.last_click_at).toLocaleDateString()}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Recent reviews (sentiment) */}
        <section className="mb-10">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Recent reviews
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentReviews.length === 0 ? (
                <EmptyState text="No reviews submitted yet." />
              ) : (
                <ul className="space-y-3">
                  {data.recentReviews.map((r, i) => (
                    <li
                      key={i}
                      className="rounded-lg border border-border bg-secondary/40 p-3"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {videoLabel(
                                r.video_name,
                                r.youtube_title,
                                r.youtube_id,
                              )}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              by {r.reviewer_name}
                            </p>
                          </div>
                          <YouTubeLink id={r.youtube_id} />
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <StarDisplay value={r.rating} size={12} />
                          <span className="text-xs text-muted-foreground">
                            {new Date(r.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      {r.review && (
                        <p className="text-sm text-muted-foreground">
                          {r.review}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Detailed favorites breakdown */}
        <FavoritesDetailSection data={data} />

        {/* Member activity */}
        <section>
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Member activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.memberActivity.length === 0 ? (
                <EmptyState text="No members yet." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="pb-2 pr-4 font-medium">Member</th>
                        <th className="pb-2 pr-4 font-medium">Email</th>
                        <th className="pb-2 pr-4 font-medium">Phone</th>
                        <th className="pb-2 pr-4 font-medium">Sign-ins</th>
                        <th className="pb-2 pr-4 font-medium">Agreement</th>
                        <th className="pb-2 font-medium">Last active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.memberActivity.map((m, i) => (
                        <tr key={i} className="border-b last:border-0">
                          <td className="py-2 pr-4 font-medium">
                            {m.first_name} {m.last_name}
                          </td>
                          <td className="py-2 pr-4 text-muted-foreground">
                            {m.email}
                          </td>
                          <td className="py-2 pr-4 text-muted-foreground">
                            {m.phone || "—"}
                          </td>
                          <td className="py-2 pr-4 tabular-nums">
                            {m.sign_in_count}
                          </td>
                          <td className="py-2 pr-4">
                            {m.agreement_accepted_at ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                <ShieldCheck className="h-3 w-3" />v
                                {m.agreement_version}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                                <ShieldX className="h-3 w-3" />
                                Not accepted
                              </span>
                            )}
                          </td>
                          <td className="py-2 text-muted-foreground">
                            {m.last_active
                              ? new Date(m.last_active).toLocaleString()
                              : "Never"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <Card className="border-border/60">
      <CardContent className="p-4">
        <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
        <p className="text-2xl font-bold tabular-nums">{value}</p>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {hint && (
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">{hint}</p>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
      <Activity className="h-4 w-4" />
      {text}
    </div>
  );
}

function FavoritesDetailSection({ data }: { data: AdminDashboardData }) {
  const [showAll, setShowAll] = useState(false);
  const TOP_N = 10;
  const rows = showAll
    ? data.favoriteDetails
    : data.favoriteDetails.slice(0, TOP_N);
  const hiddenCount = data.favoriteDetails.length - TOP_N;

  return (
    <section className="mb-10">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">
            Favorites detail
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.favoriteDetails.length === 0 ? (
            <EmptyState text="No favorites saved yet." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="pb-2 pr-4 font-medium">Video</th>
                      <th className="pb-2 pr-4 font-medium">Category</th>
                      <th className="pb-2 pr-4 font-medium">Members</th>
                      <th className="pb-2 font-medium">Saved on</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((f, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-2 pr-4">
                          <div className="flex min-w-0 items-center gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {videoLabel(
                                  f.video_name,
                                  f.youtube_title,
                                  f.video_id,
                                )}
                              </p>
                              {f.youtube_title &&
                                f.video_name &&
                                f.youtube_title !== f.video_name && (
                                  <p className="truncate text-xs text-muted-foreground">
                                    {f.video_name}
                                  </p>
                                )}
                            </div>
                            <YouTubeLink id={f.video_id} />
                          </div>
                        </td>
                        <td className="py-2 pr-4 text-muted-foreground">
                          {f.category_badge}
                        </td>
                        <td className="py-2 pr-4 tabular-nums text-muted-foreground">
                          {f.saves} {f.saves === 1 ? "member" : "members"}
                        </td>
                        <td className="py-2 text-muted-foreground">
                          {new Date(f.saved_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hiddenCount > 0 && (
                <div className="mt-3 flex justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAll((v) => !v)}
                  >
                    {showAll
                      ? "Show top 10"
                      : `View all (${data.favoriteDetails.length})`}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
