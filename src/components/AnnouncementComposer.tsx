// Admin compose form for creating announcements with the rich-text editor.
// Admin-only — the createAnnouncement server fn re-verifies has_role('admin').
// Supports saving as a draft (hidden from members) or publishing immediately.

import type { Editor } from "@tiptap/react";

import { useState, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Megaphone, Loader2, Plus, X, Save } from "lucide-react";
import { toast } from "sonner";

import { createAnnouncement } from "@/lib/announcements.functions";
import { RichTextEditor } from "@/components/RichTextEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useHydrated } from "@tanstack/react-router";

export function AnnouncementComposer() {
  const createFn = useServerFn(createAnnouncement);
  const queryClient = useQueryClient();
  const hydrated = useHydrated();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const editorRef = useRef<Editor | null>(null);

  const reset = () => {
    setTitle("");
    setBody("");
  };

  const handleSubmit = async (asDraft = false) => {
    if (!title.trim()) {
      toast.error("Please enter a title.");
      return;
    }
    // Body may contain only empty paragraphs after clearing — treat as empty.
    const stripped = body.replace(/<[^>]*>/g, "").trim();
    if (!stripped) {
      toast.error("Please write the announcement body.");
      return;
    }
    setSubmitting(true);
    try {
      await createFn({ data: { title: title.trim(), body, isDraft: asDraft } });
      toast.success(asDraft ? "Draft saved." : "Announcement published.");
      reset();
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <section className="mb-10">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-lg flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              Announcements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-muted-foreground">
              Compose a rich-text update with headings, bold, text colors,
              bullets, alignment, font sizes, graphics, and video embeds.
              Members see it in the bell notification and as an auto-popup on
              their next visit.
            </p>
            <Button onClick={() => setOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New announcement
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="mb-10">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              New announcement
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ann-title">Title</Label>
            <Input
              id="ann-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab" && !e.shiftKey) {
                  e.preventDefault();
                  editorRef.current?.commands.focus();
                }
              }}
              placeholder="e.g. New sharing tools available"
              maxLength={200}
            />
          </div>
          <div className="space-y-2">
            <Label>Message</Label>
            {hydrated ? (
              <RichTextEditor
                value={body}
                onChange={setBody}
                editorRef={editorRef}
              />
            ) : (
              <div className="flex h-40 items-center justify-center rounded-md border border-border bg-card">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Use the image button to upload a graphic (stored in your project
              storage) or paste an image URL.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={() => handleSubmit(true)}
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Save draft
            </Button>
            <Button onClick={() => handleSubmit(false)} disabled={submitting}>
              {submitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Plus className="mr-2 h-4 w-4" />
              )}
              Publish
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
