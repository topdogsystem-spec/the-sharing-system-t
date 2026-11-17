// Shared Release Forms card for the My Sharing Stats page. Lists the calling
// rep's release-form shares with copy-link + trash-can icons (matching the
// Videos Sent card), and the signed status, signer, and dates.

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { Loader2, Copy, Trash2, Check } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getReleaseFormShares,
  deleteReleaseFormShare,
} from "@/lib/release-form-shares.functions";
import type {
  ReleaseFormShareRow,
  ReleaseFormSharesData,
} from "@/lib/release-form-shares.server";

export function SharedReleaseFormsCard() {
  const fetchShares = useServerFn(getReleaseFormShares);
  const deleteShare = useServerFn(deleteReleaseFormShare);
  const [shares, setShares] = useState<ReleaseFormSharesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copyingToken, setCopyingToken] = useState<string | null>(null);
  const [deletingToken, setDeletingToken] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await fetchShares();
        if (active) setShares(result);
      } catch {
        /* non-premium or error — leave null */
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function copyLink(s: ReleaseFormShareRow) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/video-release?t=${s.token}`;
    setCopyingToken(s.token);
    let success = false;
    try {
      await navigator.clipboard.writeText(url);
      success = true;
    } catch {
      /* ignore */
    }
    if (success) toast.success("Release form link copied");
    else toast.error("Could not copy the link.");
    setCopyingToken(null);
  }

  async function deleteRow(token: string) {
    setDeletingToken(token);
    try {
      await deleteShare({ data: { token } });
      setShares((prev) =>
        prev
          ? {
              ...prev,
              shares: prev.shares.filter((s) => s.token !== token),
              total: prev.total - 1,
              signedCount: prev.shares.filter(
                (s) => s.token !== token && s.signed,
              ).length,
            }
          : prev,
      );
      toast.success("Release form link deleted");
    } catch {
      toast.error("Could not delete the release form link.");
    } finally {
      setDeletingToken(null);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">
            Shared Release Forms
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!shares) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg">
          Shared Release Forms
        </CardTitle>
      </CardHeader>
      <CardContent>
        {shares.shares.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            You haven't shared any release forms yet. Use Share Release Form on
            the home page to send one.
          </div>
        ) : (
          <>
            <div className="mb-4 flex gap-4 text-sm text-muted-foreground">
              <span>
                <strong className="text-foreground">{shares.total}</strong> sent
              </span>
              <span>
                <strong className="text-foreground">
                  {shares.signedCount}
                </strong>{" "}
                signed
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Shared with</th>
                    <th className="pb-2 pr-4 font-medium">Signed</th>
                    <th className="pb-2 pr-4 font-medium">Signer</th>
                    <th className="pb-2 pr-4 font-medium">Signed on</th>
                    <th className="pb-2 pr-4 font-medium">Sent</th>
                    <th className="pb-2 pl-2" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {shares.shares.map((s) => (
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
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void copyLink(s)}
                            disabled={copyingToken === s.token}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50"
                            aria-label="Copy release form link"
                            title="Copy release form link"
                          >
                            {copyingToken === s.token ? (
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
                                  "Delete this release form link? This cannot be undone.",
                                )
                              ) {
                                void deleteRow(s.token);
                              }
                            }}
                            disabled={deletingToken === s.token}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                            aria-label="Delete release form link"
                            title="Delete release form link"
                          >
                            {deletingToken === s.token ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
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
  );
}