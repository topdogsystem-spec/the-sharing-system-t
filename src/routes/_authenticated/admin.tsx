import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import {
  Share2,
  Users,
  Eye,
  Heart,
  Star,
  ArrowLeft,
  ShieldAlert,
  Loader2,
  Activity,
  Link2,
  CircleCheck,
  BarChart3,
  Megaphone,
  LifeBuoy,
  UsersRound,
  Gift,
} from "lucide-react";
import { toast } from "sonner";

import { useServerFn } from "@tanstack/react-start";
import { getDashboard } from "@/lib/admin.functions";
import type { AdminDashboardData } from "@/lib/admin.server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StarDisplay } from "@/components/StarRating";
import { ExternalLink } from "lucide-react";
import { MemberActivitySection } from "@/components/admin/MemberActivitySection";
import { AdminSharedReleaseForms } from "@/components/admin/SharedReleaseForms";
import {
  TopVideosSection,
  TopFavoritesSection,
  CopyLinkClicksSection,
} from "@/components/admin/TopSections";
import { AnnouncementComposer } from "@/components/AnnouncementComposer";
import { AnnouncementManager } from "@/components/AnnouncementManager";
import { AdminSupportPortal } from "@/components/admin/AdminSupportPortal";
import { adminGetSupportCounts } from "@/lib/support.functions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
  validateSearch: (search: Record<string, unknown>): { tab?: string } => {
    const tab = search.tab;
    if (
      tab === "stats" ||
      tab === "members" ||
      tab === "support" ||
      tab === "announcements"
    ) {
      return { tab };
    }
    return {};
  },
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
  const fetchCounts = useServerFn(adminGetSupportCounts);
  const { tab } = Route.useSearch();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>(tab ?? "stats");
  const [supportCounts, setSupportCounts] = useState<{
    newTickets: number;
    chatCount: number;
  }>({ newTickets: 0, chatCount: 0 });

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
    void fetchCounts()
      .then((c) => {
        if (active) setSupportCounts(c);
      })
      .catch(() => {});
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
          <Link
            to="/"
            className="flex items-center gap-2 transition-opacity hover:opacity-80"
            aria-label="The Sharing System home"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Share2 className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-heading text-lg font-bold tracking-tight">
              Admin Dashboard
            </span>
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to library
            </Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6 flex h-auto flex-wrap gap-1">
            <TabsTrigger value="stats" className="gap-1.5">
              <BarChart3 className="h-4 w-4" />
              Stats
            </TabsTrigger>
            <TabsTrigger value="members" className="gap-1.5">
              <UsersRound className="h-4 w-4" />
              Members
            </TabsTrigger>
            <TabsTrigger value="support" className="gap-1.5">
              <LifeBuoy className="h-4 w-4" />
              Support
              {supportCounts.newTickets > 0 && (
                <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                  {supportCounts.newTickets}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="announcements" className="gap-1.5">
              <Megaphone className="h-4 w-4" />
              Announcements
            </TabsTrigger>
          </TabsList>

          {/* STATS VIEW */}
          <TabsContent value="stats" className="space-y-10">
            {/* Totals */}
            <section>
              <h2 className="mb-4 font-heading text-xl font-bold">Overview</h2>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                <StatCard
                  icon={<Users className="h-5 w-5" />}
                  label="Total members"
                  value={data.totals.totalMembers}
                />
                <StatCard
                  icon={<Eye className="h-5 w-5" />}
                  label="Member video views"
                  value={data.totals.totalVideoViews}
                  hint="Views by signed-in members"
                />
                <StatCard
                  icon={<Share2 className="h-5 w-5" />}
                  label="Shared link views"
                  value={data.totals.totalSharePageViews}
                  hint="Views by people you sent links to"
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
                <StatCard
                  icon={<CircleCheck className="h-5 w-5" />}
                  label="Video completions"
                  value={data.totals.totalVideoCompletions}
                  hint="Watched to the end"
                />
                {(() => {
                  const winners = data.memberActivity.filter(
                    (m) => m.has_promotion_grant,
                  ).length;
                  const total = data.totals.totalMembers;
                  const pct =
                    total > 0 ? Math.round((winners / total) * 100) : 0;
                  return (
                    <StatCard
                      icon={<Gift className="h-5 w-5" />}
                      label="Promotion winners"
                      value={`${pct}%`}
                      hint={`${winners} of ${total} members earned the 30-day free Share Plus`}
                    />
                  );
                })()}
              </div>
            </section>

            {/* Top videos + Top favorited — two columns on desktop */}
            <div className="grid gap-6 lg:grid-cols-2">
              <TopVideosSection data={data} />
              <TopFavoritesSection data={data} />
            </div>

            {/* Sharing link clicks + Recent reviews — two columns on desktop */}
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <CopyLinkClicksSection data={data} />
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
            </div>
          </TabsContent>

          {/* ANNOUNCEMENTS VIEW */}
          <TabsContent value="announcements" className="space-y-6">
            <AnnouncementComposer />
            <AnnouncementManager />
          </TabsContent>

          {/* SUPPORT VIEW */}
          <TabsContent value="support">
            <AdminSupportPortal
              initialUnreadChat={supportCounts.chatCount}
              onChatRead={() =>
                setSupportCounts((c) => ({ ...c, chatCount: 0 }))
              }
            />
          </TabsContent>

          {/* MEMBERS VIEW */}
          <TabsContent value="members" className="space-y-10">
            <section>
              <MemberActivitySection data={data} />
            </section>
            <section>
              <AdminSharedReleaseForms />
            </section>
          </TabsContent>
        </Tabs>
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
  icon: ReactNode;
  label: string;
  value: number | string;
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
