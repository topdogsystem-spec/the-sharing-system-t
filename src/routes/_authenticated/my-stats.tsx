import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import {
  Share2,
  Eye,
  MousePointerClick,
  ArrowLeft,
  TrendingUp,
  Loader2,
  Link2,
  Layers,
  ExternalLink,
  CircleCheck,
  Trash2,
  Copy,
  Lock,
} from "lucide-react";

import { useServerFn } from "@tanstack/react-start";
import { getRepDashboard } from "@/lib/rep-dashboard.functions";
import type { RepDashboardData, RepPageRow } from "@/lib/rep-dashboard.server";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import {
  updateShareRecipientName,
  deleteShareToken,
} from "@/lib/share-tokens.functions";
import { buildShareUrl, buildBundleShareUrl } from "@/lib/productLinks";
import { format } from "date-fns";
import { useIsPremium } from "@/hooks/useIsPremium";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { UpgradeToPremium } from "@/components/UpgradeToPremium";
import { usePromotionBanner } from "@/hooks/usePromotionBanner";
import { PromotionCountdownBanner } from "@/components/PromotionCountdownBanner";
import {
  VideoSortMenu,
  sortPages,
  type SortKey,
} from "@/components/VideoSortMenu";

export const Route = createFileRoute("/_authenticated/my-stats")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "My Sharing Stats — The Sharing System" },
      {
        name: "description",
        content: "Your share page analytics: views, Buy Now clicks, and more.",
      },
      {
        property: "og:title",
        content: "My Sharing Stats — The Sharing System",
      },
      {
        property: "og:description",
        content: "Your share page analytics: views, Buy Now clicks, and more.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RepStatsPage,
});

function RepStatsPage() {
  const fetchStats = useServerFn(getRepDashboard);
  const { isPremium, loaded: premiumLoaded } = useIsPremium();
  const { isAdmin } = useIsAdmin();
  const canAccess = isPremium || isAdmin;
  const [data, setData] = useState<RepDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAllTop, setShowAllTop] = useState(false);
  const [editingToken, setEditingToken] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [savingName, setSavingName] = useState(false);
  const updateRecipient = useServerFn(updateShareRecipientName);
  const [deletingToken, setDeletingToken] = useState<string | null>(null);
  const deleteToken = useServerFn(deleteShareToken);
  const [copyingToken, setCopyingToken] = useState<string | null>(null);
  // Sort menu for the Videos Sent card
  const [sortKey, setSortKey] = useState<SortKey>("recent");
  // Promotion countdown banner + inline upgrade mount for entitled members
  // who earned the free 30-day Share Plus promotion.
  const promo = usePromotionBanner();
  const [showUpgrade, setShowUpgrade] = useState(false);

  async function copyShareLink(p: RepPageRow) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url =
      p.pageType === "bundle"
        ? buildBundleShareUrl(p.token, origin)
        : buildShareUrl(p.youtubeId ?? "", origin, p.token);
    setCopyingToken(p.token);
    let success = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        success = true;
      } else {
        throw new Error("Clipboard API not available");
      }
    } catch {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = url;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        success = document.execCommand("copy");
        textArea.remove();
      } catch {
        /* ignore */
      }
    }
    if (success) {
      toast.success("Share link copied to clipboard");
    } else {
      toast.error("Could not copy the link.");
    }
    setCopyingToken(null);
  }

  async function saveRecipientName(
    token: string,
    pageType: "video" | "bundle",
  ) {
    const name = editValue.trim();
    setSavingName(true);
    try {
      await updateRecipient({
        data: { token, pageType, recipientName: name || undefined },
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              topPages: prev.topPages.map((p) =>
                p.token === token ? { ...p, recipientName: name || null } : p,
              ),
            }
          : prev,
      );
      setEditingToken(null);
    } catch {
      toast.error("Could not save the name.");
    } finally {
      setSavingName(false);
    }
  }

  async function deleteRow(token: string, pageType: "video" | "bundle") {
    setDeletingToken(token);
    try {
      await deleteToken({ data: { token, pageType } });
      setData((prev) =>
        prev
          ? {
              ...prev,
              topPages: prev.topPages.filter((p) => p.token !== token),
            }
          : prev,
      );
      toast.success("Share link deleted");
    } catch {
      toast.error("Could not delete the share link.");
    } finally {
      setDeletingToken(null);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await fetchStats();
        if (active) setData(result);
      } catch (err) {
        if (active)
          setError(
            err instanceof Error ? err.message : "Failed to load your stats.",
          );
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center pt-16">
        <h1 className="font-heading text-2xl font-bold">Couldn't load stats</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{error}</p>
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to library
          </Link>
        </Button>
      </div>
    );
  }

  if (!data) return null;

  const maxDaily = Math.max(1, ...data.viewsOverTime.map((d) => d.views));
  const sortedPages = sortPages(data.topPages, sortKey);

  return (
    <div className="min-h-screen bg-background font-sans">
      <SiteHeader />
      <main className="container mx-auto max-w-5xl px-4 pb-12 pt-24">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold">
              My Sharing Stats
            </h1>
            <p className="text-sm text-muted-foreground">
              How your shared video pages are performing.
            </p>
          </div>
        </div>

        {/* Premium upgrade — non-paying members see the checkout CTA instead
            of the inert banner. Paying members (premium/admin) see nothing
            here since they already have access. */}
        {!canAccess && (
          <div className="mb-8">
            <UpgradeToPremium />
          </div>
        )}

        {/* Promotion countdown — entitled members who earned the free 30-day
            Share Plus promotion see a countdown urging them to upgrade before
            the free period (and 3-day grace) ends and stats are purged. */}
        {canAccess && promo.show && !promo.loading && (
          <>
            <PromotionCountdownBanner
              daysLeft={promo.daysLeft}
              graceActive={promo.graceActive}
              graceDaysLeft={promo.graceDaysLeft}
              onUpgrade={() => setShowUpgrade(true)}
            />
            {showUpgrade && (
              <div className="mb-8">
                <UpgradeToPremium />
              </div>
            )}
          </>
        )}

        {/* Overview cards */}
        <section className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          <StatCard
            icon={<Link2 className="h-5 w-5" />}
            label="Single-video pages"
            value={data.totals.singleShares}
          />
          <StatCard
            icon={<Layers className="h-5 w-5" />}
            label="Multi-video bundles"
            value={data.totals.bundleShares}
          />
          <StatCard
            icon={<Eye className="h-5 w-5" />}
            label="Total page views"
            value={data.totals.pageViews}
          />
          <StatCard
            icon={<MousePointerClick className="h-5 w-5" />}
            label="Buy Now clicks"
            value={data.totals.buyClicks}
          />
          <StatCard
            icon={<CircleCheck className="h-5 w-5" />}
            label="Video completions"
            value={data.totals.completions}
          />
        </section>

        {/* Views over time */}
        <section className="mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Views &amp; Buy Now clicks (last 14 days)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex h-40 items-stretch gap-1.5">
                {data.viewsOverTime.map((d) => {
                  const viewH = Math.round((d.views / maxDaily) * 100);
                  const clickMax = Math.max(
                    1,
                    ...data.viewsOverTime.map((x) => x.buyClicks),
                  );
                  const clickH = Math.round((d.buyClicks / clickMax) * 100);
                  return (
                    <div
                      key={d.date}
                      className="group relative flex flex-1 flex-col items-center justify-end gap-0.5"
                      title={`${d.date}: ${d.views} views, ${d.buyClicks} clicks`}
                    >
                      <div
                        className="w-full rounded-t bg-primary/30"
                        style={{ height: `${clickH}%` }}
                      />
                      <div
                        className="w-full rounded-t bg-primary"
                        style={{ height: `${viewH}%` }}
                      />
                      <span className="mt-1 hidden text-[10px] text-muted-foreground sm:block">
                        {d.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary" />
                  Views
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary/30" />
                  Buy Now clicks
                </span>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Top performing videos */}
        <section className="mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-heading text-lg">
                Videos Sent
              </CardTitle>
              <VideoSortMenu sortKey={sortKey} onSortChange={setSortKey} />
            </CardHeader>
            <CardContent>
              {sortedPages.length === 0 ? (
                <EmptyState text="You haven't shared any pages yet. Use Sharing Plus Link on a video to create your first shareable link." />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="pb-2 pr-4 font-medium">Shared with</th>
                          <th className="pb-2 pr-4 font-medium">Video</th>
                          <th className="pb-2 pr-4 font-medium">Views</th>
                          <th className="pb-2 pr-4 font-medium">Buy clicks</th>
                          <th className="pb-2 pr-4 font-medium">Completions</th>
                          <th className="pb-2 font-medium">Created</th>
                          <th className="pb-2 pl-2" aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {(showAllTop
                          ? sortedPages
                          : sortedPages.slice(0, 10)
                        ).map((p) => {
                          const isBundle = p.pageType === "bundle";
                          const breakdown = p.videoBreakdown ?? [];
                          const showBreakdown =
                            isBundle && breakdown.length > 1;
                          return (
                            <tr
                              key={p.token}
                              className="border-b last:border-0 align-top"
                            >
                              {/* Shared with — badge, page title, recipient name */}
                              <td className="py-2 pr-4">
                                <span
                                  className={`mb-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                    isBundle
                                      ? "bg-primary/10 text-primary"
                                      : "bg-secondary text-muted-foreground"
                                  }`}
                                >
                                  {isBundle ? "Bundle" : "Video"}
                                </span>
                                {p.title && (
                                  <p className="mb-1 max-w-[14rem] truncate text-sm font-semibold text-foreground">
                                    {p.title}
                                  </p>
                                )}
                                {editingToken === p.token ? (
                                  <input
                                    autoFocus
                                    value={editValue}
                                    onChange={(e) =>
                                      setEditValue(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter")
                                        void saveRecipientName(
                                          p.token,
                                          p.pageType,
                                        );
                                      if (e.key === "Escape")
                                        setEditingToken(null);
                                    }}
                                    onBlur={() =>
                                      void saveRecipientName(
                                        p.token,
                                        p.pageType,
                                      )
                                    }
                                    disabled={savingName}
                                    placeholder="Enter name…"
                                    className="w-32 rounded border border-input bg-background px-1.5 py-0.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                                  />
                                ) : (
                                  <button
                                    onClick={() => {
                                      setEditingToken(p.token);
                                      setEditValue(p.recipientName ?? "");
                                    }}
                                    className={`block text-left hover:underline ${
                                      p.recipientName
                                        ? "font-medium text-foreground"
                                        : "italic text-muted-foreground/60"
                                    }`}
                                  >
                                    {p.recipientName ?? "No Name"}
                                  </button>
                                )}
                              </td>

                              {/* Video(s) */}
                              <td className="py-2 pr-4">
                                {showBreakdown ? (
                                  <ul className="space-y-1.5">
                                    {breakdown.map((v) => (
                                      <li
                                        key={v.youtubeId}
                                        className="flex items-center gap-2"
                                      >
                                        <span className="truncate font-medium">
                                          {v.videoName ?? "Video"}
                                        </span>
                                        <a
                                          href={`https://www.youtube.com/watch?v=${v.youtubeId}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="shrink-0 text-muted-foreground/60 hover:text-primary"
                                          aria-label="Open on YouTube"
                                        >
                                          <ExternalLink className="h-3.5 w-3.5" />
                                        </a>
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span className="truncate font-medium">
                                      {p.videoName ?? "Video"}
                                    </span>
                                    {p.youtubeId && (
                                      <a
                                        href={`https://www.youtube.com/watch?v=${p.youtubeId}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="shrink-0 text-muted-foreground/60 hover:text-primary"
                                        aria-label="Open on YouTube"
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                      </a>
                                    )}
                                  </div>
                                )}
                              </td>

                              {/* Views */}
                              <td className="py-2 pr-4 tabular-nums align-top">
                                {showBreakdown ? (
                                  <ul className="space-y-1.5">
                                    {breakdown.map((v) => (
                                      <li key={v.youtubeId}>{v.views}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  p.views
                                )}
                              </td>

                              {/* Buy clicks */}
                              <td className="py-2 pr-4 tabular-nums align-top">
                                {showBreakdown ? (
                                  <ul className="space-y-1.5">
                                    {breakdown.map((v) => (
                                      <li key={v.youtubeId}>{v.buyClicks}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  p.buyClicks
                                )}
                              </td>

                              {/* Completions (with completion rate %) */}
                              <td className="py-2 pr-4 tabular-nums align-top">
                                {showBreakdown ? (
                                  <ul className="space-y-1.5">
                                    {breakdown.map((v) => (
                                      <li key={v.youtubeId}>
                                        <span>{v.completions}</span>
                                        <span className="ml-1 text-xs text-muted-foreground">
                                          (
                                          {v.views > 0
                                            ? Math.round(
                                                (v.completions / v.views) * 100,
                                              )
                                            : 0}
                                          %)
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <span>
                                    {p.completions}
                                    <span className="ml-1 text-xs text-muted-foreground">
                                      (
                                      {p.views > 0
                                        ? Math.round(
                                            (p.completions / p.views) * 100,
                                          )
                                        : 0}
                                      %)
                                    </span>
                                  </span>
                                )}
                              </td>

                              {/* Created date */}
                              <td className="py-2 align-top text-xs whitespace-nowrap text-muted-foreground">
                                {format(new Date(p.createdAt), "MMM d, yyyy")}
                              </td>

                              {/* Copy link + Delete */}
                              <td className="py-2 pl-2 pr-0 align-top">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void copyShareLink(p)}
                                    disabled={copyingToken === p.token}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50"
                                    aria-label="Copy share link"
                                    title="Copy share link"
                                  >
                                    {copyingToken === p.token ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Copy className="h-4 w-4" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (
                                        window.confirm(
                                          "Delete this share link and its stats? This cannot be undone.",
                                        )
                                      ) {
                                        void deleteRow(p.token, p.pageType);
                                      }
                                    }}
                                    disabled={deletingToken === p.token}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                                    aria-label="Delete share link"
                                    title="Delete share link"
                                  >
                                    {deletingToken === p.token ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-4 w-4" />
                                    )}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {sortedPages.length > 10 && (
                    <div className="mt-4 flex justify-center">
                      <Button
                        variant="outline"
                        onClick={() => setShowAllTop((s) => !s)}
                      >
                        {showAllTop
                          ? "Show top 10"
                          : `View all (${sortedPages.length})`}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </section>

        <div className="flex justify-center">
          <Button asChild>
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to library
            </Link>
          </Button>
        </div>
      </main>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  suffix,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  suffix?: string;
}) {
  return (
    <Card className="border-border/60">
      <CardContent className="p-4">
        <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
        <p className="text-2xl font-bold tabular-nums">
          {value}
          {suffix}
        </p>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
      <Share2 className="h-4 w-4" />
      {text}
    </div>
  );
}
