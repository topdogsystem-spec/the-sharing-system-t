// Admin announcement management — list all announcements with delete.
// Admin-only — server functions re-verify has_role('admin').

import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Megaphone, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import {
  listAllAnnouncements,
  deleteAnnouncement,
} from "@/lib/announcements.functions";
import type { Announcement } from "@/lib/announcements.server";
import { RichTextContent } from "@/components/RichTextEditor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function AnnouncementManager() {
  const listFn = useServerFn(listAllAnnouncements);
  const deleteFn = useServerFn(deleteAnnouncement);
  const queryClient = useQueryClient();

  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState<Announcement | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await listFn();
      setItems(data as Announcement[]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteFn({ data: { announcementId: pendingDelete.id } });
      toast.success("Announcement deleted.");
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Delete failed.";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="mb-10">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            Manage announcements
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-24 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No announcements yet. Use the composer above to create one.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((a) => (
                <li key={a.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setPreview(a)}
                      className="block w-full text-left"
                    >
                      <p className="truncate font-medium text-foreground hover:text-primary">
                        {a.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(a.created_at)}
                      </p>
                    </button>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => setPendingDelete(a)}
                    aria-label={`Delete ${a.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Preview dialog */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {preview?.title ?? ""}
            </DialogTitle>
            <DialogDescription>
              {preview ? formatDate(preview.created_at) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto">
            <RichTextContent html={preview?.body ?? ""} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Close
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (preview) {
                  setPendingDelete(preview);
                  setPreview(null);
                }
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog
        open={!!pendingDelete}
        onOpenChange={(o) => !o && setPendingDelete(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <X className="h-5 w-5 text-destructive" />
              Delete announcement?
            </DialogTitle>
            <DialogDescription>
              This will permanently remove
              <span className="font-medium text-foreground">
                {" "}
                {pendingDelete?.title}{" "}
              </span>
              and any graphics it references. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={deleting}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleting}
            >
              {deleting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
