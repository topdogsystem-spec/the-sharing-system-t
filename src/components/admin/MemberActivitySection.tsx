import { useState, useEffect, useMemo } from "react";
import {
  ShieldCheck,
  ShieldX,
  Check,
  Sparkles,
  Gift,
  Search,
  X,
  ArrowDownUp,
  UserCog,
  Loader2,
  Download,
  FileText,
  Calculator as CalculatorIcon,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";

import type { AdminDashboardData } from "@/lib/admin.server";
import { formatPhone } from "@/lib/phone";
import { impersonateUser } from "@/lib/impersonation.functions";
import { adminSetContributor } from "@/lib/roles.functions";
import { adminListDeactivatedMembers } from "@/lib/member-admin.functions";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useImpersonation } from "@/hooks/useImpersonation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MemberRemoveControls } from "@/components/admin/MemberRemoveControls";
import { cn } from "@/lib/utils";

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
      {text}
    </div>
  );
}

type SortKey = "sign_ins" | "share_plus" | "last_active" | "watched_all";

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "sign_ins", label: "Most sign-ins" },
  { key: "share_plus", label: "Share Plus users" },
  { key: "last_active", label: "Last active" },
  { key: "watched_all", label: "Watched all" },
];

export function MemberActivitySection({
  data,
  onRefresh,
}: {
  data: AdminDashboardData;
  onRefresh?: () => void | Promise<void>;
}) {
  const { isSuperAdmin } = useIsAdmin();
  const { impersonate } = useImpersonation();
  const navigate = useNavigate();
  const impersonateFn = useServerFn(impersonateUser);
  const toggleContributorFn = useServerFn(adminSetContributor);
  const listDeactivatedFn = useServerFn(adminListDeactivatedMembers);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  // Optimistic override so the toggle reflects immediately without waiting
  // for a dashboard refetch.
  const [contributorOverride, setContributorOverride] = useState<
    Record<string, boolean>
  >({});
  const [showAll, setShowAll] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [search, setSearch] = useState("");
  // Members whose login is banned (deactivated). Hidden from the main list;
  // the "Deactivated" filter shows only them so a super admin can restore or
  // permanently delete them.
  const [deactivatedIds, setDeactivatedIds] = useState<Set<string>>(new Set());
  const [memberFilter, setMemberFilter] = useState<"all" | "deactivated">(
    "all",
  );
  const TOP_N = 10;

  // Load which members are deactivated so they can be hidden from the list.
  useEffect(() => {
    let active = true;
    listDeactivatedFn()
      .then((res) => {
        if (active) setDeactivatedIds(new Set(res.userIds));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Shared list of members who watched every distinct video in the library.
  const watchedAllWinners = data.memberActivity.filter((m) => m.watched_all);

  // Download a CSV of every watched-all member with name, email, and phone so
  // the admin can reach out outside the platform.
  const downloadWatchedAllCsv = () => {
    if (watchedAllWinners.length === 0) {
      toast.info("No members have watched all the videos yet.");
      return;
    }
    const escape = (val: string | null | undefined) => {
      if (val == null) return "";
      const s = String(val);
      if (/["\n,]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const header = ["First name", "Last name", "Email", "Phone"].join(",");
    const lines = watchedAllWinners.map((m) =>
      [
        escape(m.first_name),
        escape(m.last_name),
        escape(m.email),
        escape(m.phone),
      ].join(","),
    );
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "watched-all-videos.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(
      `Exported ${watchedAllWinners.length} member${watchedAllWinners.length === 1 ? "" : "s"} who watched all videos.`,
    );
  };

  // Download a plain text file with just the first and last name of each
  // watched-all member.
  const downloadWatchedAllNamesTxt = () => {
    if (watchedAllWinners.length === 0) {
      toast.info("No members have watched all the videos yet.");
      return;
    }
    const lines = watchedAllWinners.map((m) =>
      `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim(),
    );
    const text = lines.join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "watched-all-videos-names.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(
      `Exported ${watchedAllWinners.length} name${watchedAllWinners.length === 1 ? "" : "s"} who watched all videos.`,
    );
  };

  const handleToggleContributor = async (
    userId: string,
    currentlyContributor: boolean,
  ) => {
    const grant = !currentlyContributor;
    setTogglingId(userId);
    try {
      await toggleContributorFn({ data: { userId, grant } });
      setContributorOverride((prev) => ({ ...prev, [userId]: grant }));
      toast.success(
        grant ? "Calculator access granted." : "Calculator access revoked.",
      );
    } catch {
      toast.error("Could not update calculator access.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleSwitchToUser = async (userId: string, email: string) => {
    setSwitchingId(userId);
    try {
      const session = await impersonateFn({ data: { targetUserId: userId } });
      await impersonate({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        target_email: session.target_email || email,
      });
      toast.success(`Now viewing as ${session.target_email || email}.`);
      await navigate({ to: "/" });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not switch to that user.";
      if (message.includes("Forbidden")) {
        toast.error("Only super admins can switch to a user.");
      } else {
        toast.error(message);
      }
    } finally {
      setSwitchingId(null);
    }
  };

  // Keep the hidden-from-list set in step when a member is deactivated or
  // reactivated from the row controls.
  const handleDeactivatedChange = (userId: string, deactivate: boolean) => {
    setDeactivatedIds((prev) => {
      const next = new Set(prev);
      if (deactivate) next.add(userId);
      else next.delete(userId);
      return next;
    });
  };

  // Filter by name/email search, then sort. The "Deactivated" filter shows
  // only banned members; the default view hides them.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const visible =
      memberFilter === "deactivated"
        ? data.memberActivity.filter((m) => deactivatedIds.has(m.user_id))
        : data.memberActivity.filter((m) => !deactivatedIds.has(m.user_id));
    if (!q) return visible;
    return visible.filter((m) => {
      const name = `${m.first_name ?? ""} ${m.last_name ?? ""}`.toLowerCase();
      return name.includes(q) || m.email.toLowerCase().includes(q);
    });
  }, [data.memberActivity, search, memberFilter, deactivatedIds]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const cmp = (
      a: (typeof filtered)[number],
      b: (typeof filtered)[number],
    ): number => {
      switch (sortKey) {
        case "sign_ins":
          return b.sign_in_count - a.sign_in_count;
        case "share_plus": {
          // Paid (active) accounts first, then promotion winners, then
          // canceled, then never subscribed.
          const rank = (s: string | null, promo: boolean) => {
            if (s === "active") return 0;
            if (promo) return 1;
            if (s === "canceled") return 2;
            return 3;
          };
          return (
            rank(a.premium_status, a.has_promotion_grant) -
            rank(b.premium_status, b.has_promotion_grant)
          );
        }
        case "last_active": {
          const av = a.last_active ? new Date(a.last_active).getTime() : 0;
          const bv = b.last_active ? new Date(b.last_active).getTime() : 0;
          return bv - av;
        }
        case "watched_all": {
          // watched_all=true first, then by completion percentage desc
          if (a.watched_all !== b.watched_all) return a.watched_all ? -1 : 1;
          const ap =
            a.watched_total > 0 ? a.watched_count / a.watched_total : 0;
          const bp =
            b.watched_total > 0 ? b.watched_count / b.watched_total : 0;
          return bp - ap;
        }
      }
      return 0;
    };
    return [...filtered].sort(cmp);
  }, [filtered, sortKey]);

  const rows = showAll ? sorted : sorted.slice(0, TOP_N);
  const hiddenCount = sorted.length - TOP_N;

  // Overall completion rates across all members, shown next to the column
  // headers so the admin can see adoption at a glance.
  const totalMembers = data.memberActivity.length;
  const agreementAcceptedCount = data.memberActivity.filter((m) =>
    Boolean(m.agreement_accepted_at),
  ).length;
  const watchedAllCount = data.memberActivity.filter(
    (m) => m.watched_all,
  ).length;
  const agreementPct =
    totalMembers > 0
      ? Math.round((agreementAcceptedCount / totalMembers) * 100)
      : 0;
  const watchedAllPct =
    totalMembers > 0 ? Math.round((watchedAllCount / totalMembers) * 100) : 0;
  const premiumCount = data.memberActivity.filter(
    (m) => m.premium_status === "active",
  ).length;
  const premiumPct =
    totalMembers > 0 ? Math.round((premiumCount / totalMembers) * 100) : 0;

  return (
    <section>
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="font-heading text-lg">
              Member activity
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {/* Export everyone who watched all videos as a downloadable CSV. */}
              <Button
                variant="outline"
                size="sm"
                onClick={downloadWatchedAllCsv}
                className="h-9 gap-1.5 text-sm"
                title="Download a CSV of everyone who watched all the videos"
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Export CSV</span>
              </Button>
              {/* Export just the names as a plain text file. */}
              <Button
                variant="outline"
                size="sm"
                onClick={downloadWatchedAllNamesTxt}
                className="h-9 gap-1.5 text-sm"
                title="Download a text file of just the names"
              >
                <FileText className="h-4 w-4" />
                <span className="hidden sm:inline">Export names</span>
              </Button>
              {/* Filter between all members and only deactivated ones, so a
                  super admin can restore or delete them. */}
              {isSuperAdmin && (
                <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => setMemberFilter("all")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      memberFilter === "all"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    All members
                  </button>
                  <button
                    type="button"
                    onClick={() => setMemberFilter("deactivated")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      memberFilter === "deactivated"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    title="Show only deactivated members"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    Deactivated ({deactivatedIds.size})
                  </button>
                </div>
              )}
              {/* Search by name/email */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email"
                  className="h-9 w-56 pl-8 pr-8 text-sm"
                />
                {search && (
                  <button
                    onClick={() => setSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              {/* Sort dropdown */}
              <div className="relative">
                <select
                  value={sortKey ?? ""}
                  onChange={(e) =>
                    setSortKey((e.target.value || null) as SortKey | null)
                  }
                  className="h-9 appearance-none rounded-md border border-input bg-background pl-8 pr-8 text-sm"
                >
                  <option value="">Sort: Default</option>
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <ArrowDownUp className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {data.memberActivity.length === 0 ? (
            <EmptyState text="No members yet." />
          ) : sorted.length === 0 ? (
            <EmptyState
              text={
                memberFilter === "deactivated"
                  ? "No deactivated members."
                  : "No members match your search."
              }
            />
          ) : (
            <>
              {memberFilter === "deactivated" && (
                <div className="mb-3 flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
                  <UserX className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    Deactivated members cannot sign in. Use{" "}
                    <span className="font-medium text-foreground">Restore</span>{" "}
                    to let them back in, or{" "}
                    <span className="font-medium text-foreground">Delete</span>{" "}
                    to remove the account permanently.
                  </span>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="pb-2 pr-4 font-medium">
                        <div className="flex items-center gap-1.5">
                          Member
                          <span className="inline-flex items-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
                            {totalMembers}
                          </span>
                        </div>
                      </th>
                      <th className="pb-2 pr-4 font-medium">Email</th>
                      <th className="pb-2 pr-4 font-medium">Phone</th>
                      <th className="pb-2 pr-4 font-medium">Sign-ins</th>
                      <th className="pb-2 pr-4 font-medium">
                        <div className="flex items-center gap-1.5">
                          Agreement
                          <span className="inline-flex items-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
                            {agreementPct}%
                          </span>
                        </div>
                      </th>
                      <th className="pb-2 pr-4 font-medium">
                        <div className="flex items-center gap-1.5">
                          Watched all
                          <span className="inline-flex items-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
                            {watchedAllPct}%
                          </span>
                        </div>
                      </th>
                      <th className="pb-2 pr-4 font-medium">
                        <div className="flex items-center gap-1.5">
                          Share Plus
                          <span className="inline-flex items-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
                            {premiumPct}%
                          </span>
                        </div>
                      </th>
                      <th className="pb-2 pr-4 font-medium">Calculator</th>
                      <th className="pb-2 font-medium">Last active</th>
                      {isSuperAdmin && (
                        <>
                          <th className="pb-2 pl-4 font-medium">Switch</th>
                          <th className="pb-2 pl-4 font-medium">Remove</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((m, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-2 pr-4 font-medium">
                          <div className="flex items-center gap-1.5">
                            <span>
                              {m.first_name} {m.last_name}
                            </span>
                            {deactivatedIds.has(m.user_id) && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                <UserX className="h-3 w-3" />
                                Deactivated
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 pr-4 text-muted-foreground">
                          {m.email ? (
                            <a
                              href={`mailto:${m.email}`}
                              className="text-primary hover:underline"
                            >
                              {m.email}
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-2 pr-4 text-muted-foreground">
                          {m.phone ? (
                            <a
                              href={`tel:${m.phone.replace(/[^+\d]/g, "")}`}
                              className="text-primary hover:underline"
                            >
                              {formatPhone(m.phone)}
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-2 pr-4 tabular-nums">
                          {m.sign_in_count}
                        </td>
                        <td className="py-2 pr-4">
                          {m.agreement_accepted_at ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                              <ShieldCheck className="h-3 w-3" />
                              {m.agreement_version}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                              <ShieldX className="h-3 w-3" />
                              Not accepted
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-4">
                          {m.watched_all ? (
                            <span className="inline-flex items-center justify-center">
                              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            </span>
                          ) : (
                            <span className="text-xs font-medium tabular-nums text-muted-foreground">
                              {Math.round(
                                m.watched_total > 0
                                  ? (m.watched_count / m.watched_total) * 100
                                  : 0,
                              )}
                              %
                              <span className="ml-1 text-muted-foreground/60">
                                ({m.watched_count}/{m.watched_total})
                              </span>
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-4">
                          <div className="flex items-center gap-1.5">
                            {m.premium_status === "active" ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                                <Sparkles className="h-3 w-3" />
                                Yes
                              </span>
                            ) : m.premium_status === "canceled" ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                                Canceled
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-muted-foreground">
                                —
                              </span>
                            )}
                            {m.has_promotion_grant && (
                              <span
                                className="inline-flex items-center justify-center rounded-full bg-amber-500/15 px-1.5 py-0.5 text-amber-600 dark:text-amber-400"
                                title="Earned the 30-day free Share Plus promotion"
                              >
                                <Gift className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 pr-4">
                          {(() => {
                            const isContrib =
                              contributorOverride[m.user_id] ??
                              m.is_contributor;
                            return (
                              <button
                                onClick={() =>
                                  handleToggleContributor(m.user_id, isContrib)
                                }
                                disabled={togglingId === m.user_id}
                                className={
                                  isContrib
                                    ? "inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/20 disabled:opacity-50"
                                    : "inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground hover:bg-muted disabled:opacity-50"
                                }
                                title={
                                  isContrib
                                    ? "Has calculator access — click to revoke"
                                    : "Grant calculator access"
                                }
                              >
                                {togglingId === m.user_id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <CalculatorIcon className="h-3 w-3" />
                                )}
                                {isContrib ? "Yes" : "No"}
                              </button>
                            );
                          })()}
                        </td>
                        <td className="py-2 text-muted-foreground">
                          {m.last_active
                            ? new Date(m.last_active).toLocaleDateString()
                            : "Never"}
                        </td>
                        {isSuperAdmin && (
                          <td className="py-2 pl-4">
                            <button
                              onClick={() =>
                                handleSwitchToUser(m.user_id, m.email)
                              }
                              disabled={switchingId === m.user_id}
                              className="inline-flex items-center justify-center rounded-full border border-primary/30 bg-primary/5 p-1.5 text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                              title={`Switch to ${m.email}`}
                              aria-label={`Switch to ${m.email}`}
                            >
                              {switchingId === m.user_id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <UserCog className="h-4 w-4" />
                              )}
                            </button>
                          </td>
                        )}
                        {isSuperAdmin && (
                          <td className="py-2 pl-4">
                            <MemberRemoveControls
                              userId={m.user_id}
                              name={
                                `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim() ||
                                m.email ||
                                "this member"
                              }
                              isDeactivated={deactivatedIds.has(m.user_id)}
                              hasActiveSubscription={
                                m.premium_status === "active"
                              }
                              onDeactivatedChange={handleDeactivatedChange}
                              onDeleted={onRefresh}
                              showLabels={memberFilter === "deactivated"}
                            />
                          </td>
                        )}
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
                    {showAll ? "Show top 10" : `View all (${sorted.length})`}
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
