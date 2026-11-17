import { useState } from "react";
import { ShieldCheck, ShieldX, Check, Sparkles, Gift } from "lucide-react";

import type { AdminDashboardData } from "@/lib/admin.server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
      {text}
    </div>
  );
}

export function MemberActivitySection({ data }: { data: AdminDashboardData }) {
  const [showAll, setShowAll] = useState(false);
  const TOP_N = 10;
  const rows = showAll
    ? data.memberActivity
    : data.memberActivity.slice(0, TOP_N);
  const hiddenCount = data.memberActivity.length - TOP_N;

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
          <CardTitle className="font-heading text-lg">
            Member activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.memberActivity.length === 0 ? (
            <EmptyState text="No members yet." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="pb-2 pr-4 font-medium">Member</th>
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
                      <th className="pb-2 font-medium">Last active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((m, i) => (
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
                        <td className="py-2 text-muted-foreground">
                          {m.last_active
                            ? new Date(m.last_active).toLocaleDateString()
                            : "Never"}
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
                      : `View all (${data.memberActivity.length})`}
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
