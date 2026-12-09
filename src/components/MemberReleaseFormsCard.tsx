// Member-facing, read-only Video Release Forms card for the Submit a Video page.
// Lists the member's own signed release forms so they can reference them at
// any time. No edit, delete, or archive actions are offered here.

import { useState } from "react";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { FileSignature, Eye, Loader2, FileText, X } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getMySignedReleaseForms } from "@/lib/release-form-shares.functions";
import type { MySignedReleaseFormRow } from "@/lib/release-form-shares.server";

export function MemberReleaseFormsCard() {
  const fetchMine = useServerFn(getMySignedReleaseForms);
  const [viewRow, setViewRow] = useState<MySignedReleaseFormRow | null>(null);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["my-signed-release-forms"],
    queryFn: () => fetchMine(),
  });

  return (
    <Card className="mb-10 border-border/60 shadow-md">
      <CardHeader>
        <CardTitle className="font-heading text-lg flex items-center gap-2">
          <FileSignature className="h-5 w-5 text-primary" />
          Video Release Forms
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : !rows || rows.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>
              You haven't signed a Video Release Form yet. Once you do, it will
              be listed here for your reference.
            </span>
            <Button asChild variant="outline" size="sm">
              <Link to="/video-release" search={{ t: undefined }}>
                <FileText className="mr-2 h-4 w-4" />
                Video Release Form
              </Link>
            </Button>
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => {
              const signerName =
                [r.signerFirstName, r.signerLastName]
                  .filter(Boolean)
                  .join(" ") || "Signed release";
              return (
                <li
                  key={r.token}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{signerName}</p>
                    <p className="text-xs text-muted-foreground">
                      Signed{" "}
                      {r.signedAt
                        ? format(new Date(r.signedAt), "MMM d, yyyy")
                        : format(new Date(r.createdAt), "MMM d, yyyy")}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setViewRow(r)}
                  >
                    <Eye className="mr-2 h-4 w-4" />
                    View
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <Dialog open={!!viewRow} onOpenChange={(o) => !o && setViewRow(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading">
              <FileSignature className="h-5 w-5 text-primary" />
              Signed Video Release Form
            </DialogTitle>
          </DialogHeader>
          {viewRow && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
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

              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setViewRow(null)}
                >
                  <X className="mr-2 h-4 w-4" />
                  Close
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
