import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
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
  Link2,
  CircleCheck,
  BarChart3,
  Megaphone,
  LifeBuoy,
  UsersRound,
  Gift,
  Calculator as CalculatorIcon,
  Video as VideoIcon,
  BookOpen,
} from "lucide-react";
import { toast } from "sonner";

import { useServerFn } from "@tanstack/react-start";
import { getDashboard } from "@/lib/admin.functions";
import type { AdminDashboardData } from "@/lib/admin.server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MemberActivitySection } from "@/components/admin/MemberActivitySection";
import { ContestLeaderboardCard } from "@/components/admin/ContestLeaderboardCard";
import { AdminSharedReleaseForms } from "@/components/admin/SharedReleaseForms";
import {
  TopVideosSection,
  TopFavoritesSection,
  CopyLinkClicksSection,
} from "@/components/admin/TopSections";
import { AnnouncementComposer } from "@/components/AnnouncementComposer";
import { AnnouncementManager } from "@/components/AnnouncementManager";
import { AdminSupportPortal } from "@/components/admin/AdminSupportPortal";
import { CalculatorAdminSection } from "@/components/admin/CalculatorAdminSection";
import { VideoSubmissionsAdmin } from "@/components/admin/VideoSubmissionsAdmin";
import { BlogAdmin } from "@/components/admin/BlogAdmin";
import { SiteHeader } from "@/components/SiteHeader";
import { adminGetSupportCounts } from "@/lib/support.functions";
import {
  adminGetAdminCommentCount,
  adminGetPendingVideoCount,
} from "@/lib/video-submissions.functions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { tab?: string } => {
    const tab = search.tab;
    if (
      tab === "stats" ||
      tab === "members" ||
      tab === "support" ||
      tab === "announcements" ||
      tab === "calculator" ||
      tab === "videos" ||
      tab === "blog"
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
  const fetchPendingVideos = useServerFn(adminGetPendingVideoCount);
  const fetchAdminComments = useServerFn(adminGetAdminCommentCount);
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>(tab ?? "stats");
  const [supportCounts, setSupportCounts] = useState<{
    newTickets: number;
    chatCount: number;
    memberReplies: number;
  }>({ newTickets: 0, chatCount: 0, memberReplies: 0 });
  const [pendingVideos, setPendingVideos] = useState(0);
  // Total Admin Comments across all submissions — powers the comment badge
  // on the Videos tab.
  const [adminComments, setAdminComments] = useState(0);

  // Refresh just the support counts. Called by the Support portal the moment a
  // ticket's member replies are opened, so the Support tab badge drops without
  // waiting for the next poll.
  const refreshSupportCounts = useCallback(async () => {
    try {
      setSupportCounts(await fetchCounts());
    } catch {
      // Keep the counts already on screen if the refresh fails.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const refreshCounts = () =>
      Promise.all([
        fetchCounts(),
        fetchPendingVideos().catch(() => 0),
        fetchAdminComments().catch(() => 0),
      ])
        .then(([c, pv, ac]) => {
          if (active) {
            setSupportCounts(c);
            setPendingVideos(pv);
            setAdminComments(ac);
          }
        })
        .catch(() => {});
    void refreshCounts();
    // Poll so the Support tab + Admin Chat tab badges stay current with the
    // header badge (which polls on its own). Stops once the support tab is
    // open and the chat has been marked read.
    const interval = setInterval(refreshCounts, 15_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the visible tab in step with the ?tab= search param so the header
  // sub-menu links land on the right tab even when the admin page is already
  // open.
  useEffect(() => {
    if (tab) setActiveTab(tab);
  }, [tab]);

  // Tab clicks also update the URL, so the header links always reflect the
  // tab on screen and repeat clicks on the same link still work.
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    void navigate({ search: { tab: value }, replace: true });
  };

  // Re-fetch the dashboard after a member is deactivated or deleted so the
  // member table reflects the change immediately.
  const refreshDashboard = async () => {
    try {
      setData(await fetchDashboard());
    } catch {
      // Keep the current data on screen if the refresh fails.
    }
  };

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
      <SiteHeader />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        {/* Sticky tab bar — mirrors the Sharing Hub nav: full-width, sticky
            just below the header, centered pill triggers, same height. */}
        <div className="sticky top-16 z-30 mt-16 border-b border-border bg-background/95 backdrop-blur">
          <div className="container mx-auto max-w-6xl px-4">
            <TabsList className="flex h-12 w-full justify-center gap-1 rounded-none border-b-0 bg-transparent p-0">
              <TabsTrigger
                value="stats"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium data-[state=active]:bg-primary/15 data-[state=active]:text-primary data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-muted data-[state=inactive]:hover:text-foreground"
              >
                <BarChart3 className="h-4 w-4" />
                <span className="hidden sm:inline">Stats</span>
              </TabsTrigger>
              <TabsTrigger
                value="members"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium data-[state=active]:bg-primary/15 data-[state=active]:text-primary data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-muted data-[state=inactive]:hover:text-foreground"
              >
                <UsersRound className="h-4 w-4" />
                <span className="hidden sm:inline">Members</span>
              </TabsTrigger>
              <TabsTrigger
                value="support"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium data-[state=active]:bg-primary/15 data-[state=active]:text-primary data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-muted data-[state=inactive]:hover:text-foreground"
              >
                <LifeBuoy className="h-4 w-4" />
                <span className="hidden sm:inline">Support</span>
                {supportCounts.newTickets > 0 && (
                  <span
                    className="ml-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground"
                    title={`${supportCounts.newTickets} new ticket${supportCounts.newTickets === 1 ? "" : "s"} awaiting a reply`}
                  >
                    {supportCounts.newTickets}
                  </span>
                )}
                {supportCounts.memberReplies > 0 && (
                  <span
                    className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground"
                    title={`${supportCounts.memberReplies} new member repl${supportCounts.memberReplies === 1 ? "y" : "ies"} to read`}
                  >
                    {supportCounts.memberReplies}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="announcements"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium data-[state=active]:bg-primary/15 data-[state=active]:text-primary data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-muted data-[state=inactive]:hover:text-foreground"
              >
                <Megaphone className="h-4 w-4" />
                <span className="hidden sm:inline">Announcements</span>
              </TabsTrigger>
              <TabsTrigger
                value="calculator"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium data-[state=active]:bg-primary/15 data-[state=active]:text-primary data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-muted data-[state=inactive]:hover:text-foreground"
              >
                <CalculatorIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Calculator</span>
              </TabsTrigger>
              <TabsTrigger
                value="videos"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium data-[state=active]:bg-primary/15 data-[state=active]:text-primary data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-muted data-[state=inactive]:hover:text-foreground"
              >
                <VideoIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Videos</span>
                {pendingVideos > 0 && (
                  <span className="ml-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground">
                    {pendingVideos}
                  </span>
                )}
                {/* New Admin Comments from other admins — clears once the
                    Videos tab has been opened. */}
                {adminComments > 0 && (
                  <span
                    className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/15 px-1 text-[11px] font-bold leading-none text-primary"
                    title={`${adminComments} new admin comment${adminComments === 1 ? "" : "s"} from other admins`}
                  >
                    {adminComments}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="blog"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium data-[state=active]:bg-primary/15 data-[state=active]:text-primary data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-muted data-[state=inactive]:hover:text-foreground"
              >
                <BookOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Blog</span>
              </TabsTrigger>
            </TabsList>
          </div>
        </div>

        <main className="container mx-auto max-w-6xl px-4 py-8">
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

            {/* Sharing link clicks */}
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <CopyLinkClicksSection data={data} />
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
              onCountsChanged={refreshSupportCounts}
            />
          </TabsContent>

          {/* MEMBERS VIEW */}
          <TabsContent value="members" className="space-y-10">
            {/* Holiday Sharing Contest leaderboard sits above the member table so the
                top performers in each segment are visible at a glance. */}
            <ContestLeaderboardCard />
            <section>
              <MemberActivitySection data={data} onRefresh={refreshDashboard} />
            </section>
          </TabsContent>

          {/* CALCULATOR VIEW */}
          <TabsContent value="calculator" className="space-y-6">
            <CalculatorAdminSection />
          </TabsContent>

          {/* VIDEOS VIEW — review member-submitted videos */}
          <TabsContent value="videos" className="space-y-6">
            {/* Opening this tab marks other admins' comments as seen, so the
                comment badges clear. */}
            <VideoSubmissionsAdmin onCommentsSeen={() => setAdminComments(0)} />
            <section>
              <AdminSharedReleaseForms />
            </section>
          </TabsContent>

          {/* BLOG VIEW — write the articles members share from the Pages library */}
          <TabsContent value="blog" className="space-y-6">
            <BlogAdmin />
          </TabsContent>
        </main>
      </Tabs>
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
