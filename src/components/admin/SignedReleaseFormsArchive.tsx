// Admin-only: Signed Release Forms Archive. Lists every signed release form
// across all reps, lets the admin view the full details + signature image in
// a dialog, and toggle the archived flag.

import { useState, useEffect } from "react";
import { format } from "date-fns";
import {
  FileSignature,
  Archive,
  ArchiveRestore,
  Eye,
  Loader2,
  X,
  Check,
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
  getSignedReleaseFormsFn,
  setReleaseFormArchived,
} from "@/lib/release-form-shares.functions";
import type { SignedReleaseFormRow } from "@/lib/release-form-shares.server";

export function SignedReleaseFormsArchive() {
  const fetchSigned = useServerFn(getSignedReleaseFormsFn);
  const toggleArchived = useServerFn(setReleaseFormArchived);
  const [rows, setRows] = useState<SignedReleaseFormRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewRow, setViewRow] = useState<SignedReleaseFormRow | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [showArchivedOnly, setShowArchivedOnly] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await fetchSigned();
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

  async function handleToggle(row: SignedReleaseFormRow) {
    if (toggling) return;
    setToggling(row.token);
    try {
      await toggleArchived({
        data: { token: row.token, archived: !row.archived },
      });
      setRows((prev) =>
        prev.map((r) =>
          r.token === row.token ? { ...r, archived: !r.archived } : r,
        ),
      );
      toast.success(row.archived ? "Moved back to active" : "Archived");
    } catch {
      toast.error("Could not update archive status.");
    } finally {
      setToggling(null);
    }
  }

  const filtered = showArchivedOnly
    ? rows.filter((r) => r.archived)
    : rows.filter((r) => !r.archived);
  const archivedCount = rows.filter((r) => r.archived).length;

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-heading text-lg">
            <FileSignature className="h-5 w-5 text-primary" />
            Signed Release Forms Archive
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
            Signed Release Forms Archive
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
              : "No signed release forms yet."}
          </div>
        ) : (
          <>
            <div className="mb-4 flex gap-4 text-sm text-muted-foreground">
              <span>
                <strong className="text-foreground">{rows.length}</strong> total
                signed
              </span>
              <span>
                <strong className="text-foreground">{archivedCount}</strong>{" "}
                archived
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Rep</th>
                    <th className="pb-2 pr-4 font-medium">Signer</th>
                    <th className="pb-2 pr-4 font-medium">Email</th>
                    <th className="pb-2 pr-4 font-medium">Shared with</th>
                    <th className="pb-2 pr-4 font-medium">Signed on</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 pl-2" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr
                      key={r.token}
                      className="border-b last:border-0 align-top"
                    >
                      <td className="py-2 pr-4 font-medium">{r.repName}</td>
                      <td className="py-2 pr-4">
                        {[r.signerFirstName, r.signerLastName]
                          .filter(Boolean)
                          .join(" ") || "—"}
                      </td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {r.signerEmail || "—"}
                      </td>
                      <td className="py-2 pr-4">
                        <span
                          className={
                            r.recipientName
                              ? "text-foreground"
                              : "italic text-muted-foreground/60"
                          }
                        >
                          {r.recipientName ?? "No Name"}
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-xs whitespace-nowrap text-muted-foreground">
                        {r.signedAt
                          ? format(new Date(r.signedAt), "MMM d, yyyy")
                          : "—"}
                      </td>
                      <td className="py-2 pr-4">
                        {r.archived ? (
                          <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                            <Archive className="h-3 w-3" />
                            Archived
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                            <Check className="h-3 w-3" />
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-2 pl-2 pr-0">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewRow(r)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                            aria-label="View release form"
                            title="View release form"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggle(r)}
                            disabled={toggling === r.token}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50"
                            aria-label={r.archived ? "Restore" : "Archive"}
                            title={r.archived ? "Restore" : "Archive"}
                          >
                            {toggling === r.token ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : r.archived ? (
                              <ArchiveRestore className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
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

      {/* View dialog */}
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
                  disabled={toggling === viewRow.token}
                >
                  {toggling === viewRow.token ? (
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
