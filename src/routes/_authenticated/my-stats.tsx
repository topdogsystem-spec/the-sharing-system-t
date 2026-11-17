import { format } from "date-fns";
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
  CircleCheck,
  Search,
  X,
  FileSignature,
  Copy,
  Check,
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
import {
  getReleaseFormShares,
  mintReleaseFormShare,
} from "@/lib/release-form-shares.functions";
import type {
  ReleaseFormShareRow,
  ReleaseFormSharesData,
} from "@/lib/release-form-shares.server";
import { buildShareUrl, buildBundleShareUrl } from "@/lib/productLinks";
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
import { VideoSentRow } from "@/components/VideoSentRow";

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
  // Search filter for the Videos Sent card (by recipient name or title)
  const [searchQuery, setSearchQuery] = useState("");
  // Release-form shares (premium feature)
  const fetchReleaseShares = useServerFn(getReleaseFormShares);
  const [releaseShares, setReleaseShares] =
    useState<ReleaseFormSharesData | null>(null);
  const [copyingReleaseToken, setCopyingReleaseToken] = useState<string | null>(
    null,
  );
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
    // Fetch release-form shares (premium feature; silently ignored for
    // non-premium members).
    (async () => {
      try {
        const result = await fetchReleaseShares();
        setReleaseShares(result);
      } catch {
        /* non-premium or error — leave null */
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function copyReleaseLink(s: ReleaseFormShareRow) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/video-release?t=${s.token}`;
    setCopyingReleaseToken(s.token);
    let success = false;
    try {
      await navigator.clipboard.writeText(url);
      success = true;
    } catch {
      /* ignore */
    }
    if (success) toast.success("Release form link copied");
    else toast.error("Could not copy the link.");
    setCopyingReleaseToken(null);
  }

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
  const filteredPages = searchQuery.trim()
    ? sortedPages.filter((p) => {
        const q = searchQuery.toLowerCase();
        return (
          (p.recipientName ?? "").toLowerCase().includes(q) ||
          (p.title ?? "").toLowerCase().includes(q)
        );
      })
    : sortedPages;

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
            <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="font-heading text-lg">
                Videos Sent
              </CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search by name…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-9 w-40 rounded-md border border-input bg-background pl-8 pr-8 text-sm focus:outline-none focus:ring-1 focus:ring-primary sm:w-52"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground/60 transition-colors hover:text-foreground"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <VideoSortMenu sortKey={sortKey} onSortChange={setSortKey} />
              </div>
            </CardHeader>
            <CardContent>
              {filteredPages.length === 0 ? (
                <EmptyState
                  text={
                    searchQuery.trim()
                      ? `No shares match "${searchQuery.trim()}".`
                      : "You haven't shared any pages yet. Use Sharing Plus Link on a video to create your first shareable link."
                  }
                />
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
                          ? filteredPages
                          : filteredPages.slice(0, 10)
                        ).map((p) => (
                          <VideoSentRow
                            key={p.token}
                            p={p}
                            editingToken={editingToken}
                            editValue={editValue}
                            savingName={savingName}
                            copyingToken={copyingToken}
                            deletingToken={deletingToken}
                            setEditValue={setEditValue}
                            setEditingToken={setEditingToken}
                            saveRecipientName={saveRecipientName}
                            copyShareLink={copyShareLink}
                            deleteRow={deleteRow}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {filteredPages.length > 10 && (
                    <div className="mt-4 flex justify-center">
                      <Button
                        variant="outline"
                        onClick={() => setShowAllTop((s) => !s)}
                      >
                        {showAllTop
                          ? "Show top 10"
                          : `View all (${filteredPages.length})`}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Shared Release Forms — premium feature */}
        {canAccess && releaseShares && (
          <section className="mb-8">
            <Card>
              <CardHeader>
                <CardTitle className="font-heading text-lg">
                  Shared Release Forms
                </CardTitle>
              </CardHeader>
              <CardContent>
                {releaseShares.shares.length === 0 ? (
                  <EmptyState text="You haven't shared any release forms yet. Use Share Release Form on the home page to send one." />
                ) : (
                  <>
                    <div className="mb-4 flex gap-4 text-sm text-muted-foreground">
                      <span>
                        <strong className="text-foreground">
                          {releaseShares.total}
                        </strong>{" "}
                        sent
                      </span>
                      <span>
                        <strong className="text-foreground">
                          {releaseShares.signedCount}
                        </strong>{" "}
                        signed
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                            <th className="pb-2 pr-4 font-medium">
                              Shared with
                            </th>
                            <th className="pb-2 pr-4 font-medium">Signed</th>
                            <th className="pb-2 pr-4 font-medium">Signer</th>
                            <th className="pb-2 pr-4 font-medium">Signed on</th>
                            <th className="pb-2 pr-4 font-medium">Sent</th>
                            <th className="pb-2 pl-2" aria-label="Actions" />
                          </tr>
                        </thead>
                        <tbody>
                          {releaseShares.shares.map((s) => (
                            <tr
                              key={s.token}
                              className="border-b last:border-0 align-top"
                            >
                              <td className="py-2 pr-4">
                                <span
                                  className={
                                    s.recipientName
                                      ? "font-medium text-foreground"
                                      : "italic text-muted-foreground/60"
                                  }
                                >
                                  {s.recipientName ?? "No Name"}
                                </span>
                              </td>
                              <td className="py-2 pr-4">
                                {s.signed ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                                    <Check className="h-3 w-3" />
                                    Signed
                                  </span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    Not signed
                                  </span>
                                )}
                              </td>
                              <td className="py-2 pr-4 text-muted-foreground">
                                {s.signed
                                  ? [s.signerFirstName, s.signerLastName]
                                      .filter(Boolean)
                                      .join(" ") ||
                                    s.signerEmail ||
                                    "—"
                                  : "—"}
                              </td>
                              <td className="py-2 pr-4 text-xs whitespace-nowrap text-muted-foreground">
                                {s.signedAt
                                  ? format(new Date(s.signedAt), "MMM d, yyyy")
                                  : "—"}
                              </td>
                              <td className="py-2 pr-4 text-xs whitespace-nowrap text-muted-foreground">
                                {format(new Date(s.createdAt), "MMM d, yyyy")}
                              </td>
                              <td className="py-2 pl-2 pr-0">
                                <button
                                  type="button"
                                  onClick={() => void copyReleaseLink(s)}
                                  disabled={copyingReleaseToken === s.token}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50"
                                  aria-label="Copy release form link"
                                  title="Copy release form link"
                                >
                                  {copyingReleaseToken === s.token ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Copy className="h-4 w-4" />
                                  )}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </section>
        )}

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
