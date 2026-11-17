// Admin Shared Release Forms card. Lists every release form sent by any rep
// across the platform, with copy-link + view + archive + trash-can icons
// (matching the Videos Sent card), signed status, signer info, and dates.
// This combines the former "Shared Release Forms" and "Signed Release Forms
// Archive" cards into one — the view dialog shows the captured signature, and
// the archive toggle replaces the separate archive section.

import { useState, useEffect } from "react";
import { format } from "date-fns";
import {
  Loader2,
  Copy,
  Trash2,
  Check,
  FileSignature,
  Trash,
  Eye,
  Archive,
  ArchiveRestore,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getAllReleaseFormSharesFn,
  adminDeleteReleaseFormShare,
  setReleaseFormArchived,
} from "@/lib/release-form-shares.functions";
import type { AdminReleaseFormShareRow } from "@/lib/release-form-shares.server";

export function AdminSharedReleaseForms() {
  const fetchShares = useServerFn(getAllReleaseFormSharesFn);
  const deleteShare = useServerFn(adminDeleteReleaseFormShare);
  const toggleArchived = useServerFn(setReleaseFormArchived);
  const [rows, setRows] = useState<AdminReleaseFormShareRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [copyingToken, setCopyingToken] = useState<string | null>(null);
  const [deletingToken, setDeletingToken] = useState<string | null>(null);
  const [togglingToken, setTogglingToken] = useState<string | null>(null);
  const [viewRow, setViewRow] = useState<AdminReleaseFormShareRow | null>(null);
  const [showArchivedOnly, setShowArchivedOnly] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await fetchShares();
        if (active) setRows(result);
      } catch {
        /* not admin or error */
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function copyLink(s: AdminReleaseFormShareRow) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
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
      setRows((prev) => prev.filter((r) => r.token !== token));
      toast.success("Release form link deleted");
    } catch {
      toast.error("Could not delete the release form link.");
    } finally {
      setDeletingToken(null);
    }
  }

  async function handleToggle(row: AdminReleaseFormShareRow) {
    if (togglingToken) return;
    setTogglingToken(row.token);
    try {
      await toggleArchived({
        data: { token: row.token, archived: !row.archived },
      });
      setRows((prev) =>
        prev.map((r) =>
          r.token === row.token ? { ...r, archived: !r.archived } : r,
        ),
      );
      if (viewRow?.token === row.token) {
        setViewRow((vr) => (vr ? { ...vr, archived: !vr.archived } : vr));
      }
      toast.success(row.archived ? "Moved back to active" : "Archived");
    } catch {
      toast.error("Could not update archive status.");
    } finally {
      setTogglingToken(null);
    }
  }

  const filtered = showArchivedOnly ? rows.filter((r) => r.archived) : rows;
  const archivedCount = rows.filter((r) => r.archived).length;

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-heading text-lg">
            <FileSignature className="h-5 w-5 text-primary" />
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

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 font-heading text-lg">
            <FileSignature className="h-5 w-5 text-primary" />
            Shared Release Forms
          </CardTitle>
          <Button
            variant={showArchivedOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setShowArchivedOnly((v) => !v)}
          >
            <Archive className="mr-2 h-4 w-4" />
            {showArchivedOnly
              ? `Archived (${archivedCount})`
              : `Active (${rows.length - archivedCount})`}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            <FileSignature className="h-4 w-4" />
            {showArchivedOnly
              ? "No archived release forms."
              : "No release forms have been shared yet."}
          </div>
        ) : (
          <>
            <div className="mb-4 flex gap-4 text-sm text-muted-foreground">
              <span>
                <strong className="text-foreground">{rows.length}</strong> sent
              </span>
              <span>
                <strong className="text-foreground">
                  {rows.filter((s) => s.signed).length}
                </strong>{" "}
                signed
              </span>
              {archivedCount > 0 && (
                <span>
                  <strong className="text-foreground">{archivedCount}</strong>{" "}
                  archived
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Rep</th>
                    <th className="pb-2 pr-4 font-medium">Shared with</th>
                    <th className="pb-2 pr-4 font-medium">Signed</th>
                    <th className="pb-2 pr-4 font-medium">Signer</th>
                    <th className="pb-2 pr-4 font-medium">Signed on</th>
                    <th className="pb-2 pr-4 font-medium">Sent</th>
                    <th className="pb-2 pl-2" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr
                      key={s.token}
                      className="border-b last:border-0 align-top"
                    >
                      <td className="py-2 pr-4 font-medium">{s.repName}</td>
                      <td className="py-2 pr-4">
                        <span
                          className={
                            s.recipientName
                              ? "text-foreground"
                              : "italic text-muted-foreground/60"
                          }
                        >
                          {s.recipientName ?? "No Name"}
                        </span>
                      </td>
                      <td className="py-2 pr-4">
                        {s.deletedByUser ? (
                          <span className="inline-flex items-center gap-1 rounded bg-destructive/10 px-1.5 py-0.5 text-xs font-medium text-destructive">
                            <Trash className="h-3 w-3" />
                            Deleted by user
                          </span>
                        ) : s.signed ? (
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
                          {s.signed && (
                            <button
                              type="button"
                              onClick={() => setViewRow(s)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                              aria-label="View signed release form"
                              title="View signed release form"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          )}
                          {s.signed && (
                            <button
                              type="button"
                              onClick={() => void handleToggle(s)}
                              disabled={togglingToken === s.token}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50"
                              aria-label={s.archived ? "Restore" : "Archive"}
                              title={s.archived ? "Restore" : "Archive"}
                            >
                              {togglingToken === s.token ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : s.archived ? (
                                <ArchiveRestore className="h-4 w-4" />
                              ) : (
                                <Archive className="h-4 w-4" />
                              )}
                            </button>
                          )}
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

      {/* View signed release form dialog */}
      <Dialog
        open={viewRow !== null}
        onOpenChange={(open) => !open && setViewRow(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading">
              <FileSignature className="h-5 w-5 text-primary" />
              Signed Release Form
            </DialogTitle>
          </DialogHeader>
          {viewRow && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <DetailField label="Rep" value={viewRow.repName} />
                <DetailField
                  label="Shared with"
                  value={viewRow.recipientName ?? "No Name"}
                />
                <DetailField
                  label="Signer"
                  value={
                    [viewRow.signerFirstName, viewRow.signerLastName]
                      .filter(Boolean)
                      .join(" ") || "—"
                  }
                />
                <DetailField label="Email" value={viewRow.signerEmail ?? "—"} />
                <DetailField
                  label="Signed on"
                  value={
                    viewRow.signedAt
                      ? format(new Date(viewRow.signedAt), "MMM d, yyyy")
                      : "—"
                  }
                />
                <DetailField
                  label="Sent on"
                  value={format(new Date(viewRow.createdAt), "MMM d, yyyy")}
                />
              </div>

              {viewRow.signatureDataUrl ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Signature
                  </p>
                  <div className="rounded-lg border border-border bg-secondary/30 p-3">
                    <img
                      src={viewRow.signatureDataUrl}
                      alt="Signature"
                      className="mx-auto max-h-32"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No signature image was captured for this form.
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setViewRow(null)}
                >
                  <X className="mr-2 h-4 w-4" />
                  Close
                </Button>
                <Button
                  size="sm"
                  onClick={() => void handleToggle(viewRow)}
                  disabled={togglingToken === viewRow.token}
                >
                  {togglingToken === viewRow.token ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : viewRow.archived ? (
                    <ArchiveRestore className="mr-2 h-4 w-4" />
                  ) : (
                    <Archive className="mr-2 h-4 w-4" />
                  )}
                  {viewRow.archived ? "Restore" : "Archive"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
