// Admin announcement management — list all announcements with delete + edit.
// Drafts are shown with a badge and can be published (made visible to members)
// or edited. Admin-only — server functions re-verify has_role('admin').

import { useEffect, useState, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Megaphone, Loader2, Trash2, X, Pencil, Send, Eye } from "lucide-react";
import type { Editor } from "@tiptap/react";
import { toast } from "sonner";

import {
  listAllAnnouncements,
  deleteAnnouncement,
  updateAnnouncement,
  publishAnnouncement,
} from "@/lib/announcements.functions";
import type { Announcement } from "@/lib/announcements.server";
import { RichTextContent, RichTextEditor } from "@/components/RichTextEditor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  const updateFn = useServerFn(updateAnnouncement);
  const publishFn = useServerFn(publishAnnouncement);
  const queryClient = useQueryClient();

  const [items, setItems] = useState<Announcement[]>([]);
  // Unique member view count per announcement id.
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState<Announcement | null>(null);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const editorRef = useRef<Editor | null>(null);

  const handlePublish = async (a: Announcement) => {
    setPublishingId(a.id);
    try {
      await publishFn({ data: { announcementId: a.id } });
      toast.success("Draft published to members.");
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Publish failed.";
      toast.error(msg);
    } finally {
      setPublishingId(null);
    }
  };

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await listFn();
      setItems((data?.announcements ?? []) as Announcement[]);
      setViewCounts(data?.viewCounts ?? {});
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

  const startEdit = (a: Announcement) => {
    setEditTitle(a.title);
    setEditBody(a.body);
    setEditing(a);
  };

  const saveEdit = async () => {
    if (!editing) return;
    if (!editTitle.trim()) {
      toast.error("Please enter a title.");
      return;
    }
    const stripped = editBody.replace(/<[^>]*>/g, "").trim();
    if (!stripped) {
      toast.error("Please write the announcement body.");
      return;
    }
    setSaving(true);
    try {
      await updateFn({
        data: {
          announcementId: editing.id,
          title: editTitle.trim(),
          body: editBody,
        },
      });
      toast.success("Announcement updated.");
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Update failed.";
      toast.error(msg);
    } finally {
      setSaving(false);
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
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge
                      variant="secondary"
                      className="mr-1 gap-1 tabular-nums"
                      title={`${viewCounts[a.id] ?? 0} unique ${
                        (viewCounts[a.id] ?? 0) === 1 ? "view" : "views"
                      }`}
                    >
                      <Eye className="h-3 w-3" aria-hidden />
                      {viewCounts[a.id] ?? 0}
                    </Badge>
                    {a.is_draft && (
                      <Badge
                        variant="secondary"
                        className="mr-1 bg-amber-500/15 text-amber-700 dark:text-amber-400"
                      >
                        Draft
                      </Badge>
                    )}
                    {a.is_draft && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground hover:text-primary"
                        onClick={() => handlePublish(a)}
                        disabled={publishingId === a.id}
                        aria-label={`Publish ${a.title}`}
                      >
                        {publishingId === a.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-primary"
                      onClick={() => startEdit(a)}
                      aria-label={`Edit ${a.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setPendingDelete(a)}
                      aria-label={`Delete ${a.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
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

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle className="text-lg flex items-center gap-2">
              <Pencil className="h-5 w-5 text-primary" />
              Edit announcement
            </DialogTitle>
            <DialogDescription>
              Update the title or message below.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 space-y-4 overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Tab" && !e.shiftKey) {
                    e.preventDefault();
                    editorRef.current?.commands.focus();
                  }
                }}
                placeholder="Announcement title"
                maxLength={200}
              />
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <RichTextEditor
                value={editBody}
                onChange={setEditBody}
                editorRef={editorRef}
                placeholder="Write your announcement…"
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={saving}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="button" onClick={saveEdit} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Pencil className="mr-2 h-4 w-4" />
              )}
              Save changes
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
