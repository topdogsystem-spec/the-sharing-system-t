import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Video,
  Youtube,
  Upload,
  Loader2,
  Trash2,
  Check,
  FileText,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  createVideoSubmission,
  deleteVideoSubmission,
  getMyVideoSubmissions,
  markMyVideoSubmissionsSeen,
} from "@/lib/video-submissions.functions";
import type { VideoSubmission } from "@/lib/video-submissions.server";
import { SiteHeader } from "@/components/SiteHeader";
import { SharingHubNav } from "@/components/SharingHubNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MemberReleaseFormsCard } from "@/components/MemberReleaseFormsCard";

export const Route = createFileRoute("/_authenticated/submit-video")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Submit a Video — The Sharing System" },
      {
        name: "description",
        content:
          "Submit your own pet or experience video for review. Share a YouTube link or upload a file.",
      },
      {
        property: "og:title",
        content: "Submit a Video — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Submit your own pet or experience video for review. Share a YouTube link or upload a file.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SubmitVideoPage,
});

const MAX_FILE_BYTES = 200 * 1024 * 1024; // 200 MB

function SubmitVideoPage() {
  const fetchMine = useServerFn(getMyVideoSubmissions);
  const createFn = useServerFn(createVideoSubmission);
  const deleteFn = useServerFn(deleteVideoSubmission);
  const queryClient = useQueryClient();

  const { user } = Route.useRouteContext();
  const userId = user.id;

  const { data: mine } = useQuery({
    queryKey: ["my-video-submissions"],
    queryFn: () => fetchMine(),
  });

  const markSeenFn = useServerFn(markMyVideoSubmissionsSeen);

  useEffect(() => {
    markSeenFn()
      .then(
        () =>
          void queryClient.invalidateQueries({
            queryKey: ["unseen-video-notes"],
          }),
      )
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sourceType, setSourceType] = useState<"youtube" | "upload">("upload");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  const reset = () => {
    setTitle("");
    setDescription("");
    setYoutubeUrl("");
    setFile(null);
    setUploadPct(0);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (f && f.size > MAX_FILE_BYTES) {
      toast.error(
        "That file is larger than 200 MB. Please choose a smaller one.",
      );
      return;
    }
    setFile(f);
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast.error("Please enter a title.");
      return;
    }
    setSubmitting(true);
    try {
      if (sourceType === "youtube") {
        await createFn({
          data: {
            title,
            description,
            sourceType: "youtube",
            youtubeId: youtubeUrl,
          },
        });
      } else {
        if (!file) {
          toast.error("Please choose a video file to upload.");
          setSubmitting(false);
          return;
        }
        // Upload to the private bucket under the member's own folder.
        const ext = file.name.includes(".")
          ? file.name.slice(file.name.lastIndexOf("."))
          : "";
        const objectName = `${crypto.randomUUID()}${ext}`;
        const path = `${userId}/${objectName}`;
        const { error: upErr } = await supabase.storage
          .from("video-submissions")
          .upload(path, file, {
            contentType: file.type || "video/mp4",
            upsert: false,
          });
        if (upErr) throw upErr;
        await createFn({
          data: {
            title,
            description,
            sourceType: "upload",
            storagePath: path,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type || null,
          },
        });
      }
      toast.success("Your video was submitted for review. Thank you!");
      reset();
      void queryClient.invalidateQueries({
        queryKey: ["my-video-submissions"],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Submission failed.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
      setUploadPct(0);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this submission? This cannot be undone.")) return;
    try {
      await deleteFn({ data: { id } });
      toast.success("Submission deleted.");
      void queryClient.invalidateQueries({
        queryKey: ["my-video-submissions"],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  return (
    <div className="min-h-screen bg-background font-sans">
      <SiteHeader />
      <SharingHubNav />
      <main className="container mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8 text-center">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold mb-2">
            Submit a Video
          </h1>
          <p className="text-muted-foreground text-sm max-w-xl mx-auto">
            Share your own pet or product experience video for review. Paste a
            YouTube link, or upload a video file. An admin will review your
            submission before it appears in the library.
          </p>
        </div>

        <Card className="mb-10 border-border/60 shadow-lg">
          <CardHeader>
            <CardTitle className="font-heading text-lg flex items-center gap-2">
              <Video className="h-5 w-5 text-primary" />
              New submission
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Source type toggle */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSourceType("upload")}
                className={`flex items-center justify-center gap-2 rounded-lg border-2 px-4 py-3 text-sm font-medium transition-colors ${
                  sourceType === "upload"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Upload className="h-4 w-4" />
                Upload a file
              </button>
              <button
                type="button"
                onClick={() => setSourceType("youtube")}
                className={`flex items-center justify-center gap-2 rounded-lg border-2 px-4 py-3 text-sm font-medium transition-colors ${
                  sourceType === "youtube"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Youtube className="h-4 w-4" />
                YouTube link
              </button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="vs-title">Title</Label>
              <Input
                id="vs-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. My dog loves the Companion Supplement"
                maxLength={120}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vs-desc">Description (optional)</Label>
              <Textarea
                id="vs-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell us a little about the video…"
                maxLength={1000}
                rows={3}
              />
            </div>

            {sourceType === "youtube" ? (
              <div className="space-y-2">
                <Label htmlFor="vs-yt">YouTube link</Label>
                <Input
                  id="vs-yt"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=… or https://youtu.be/…"
                />
                <p className="text-xs text-muted-foreground">
                  Paste the full YouTube URL. We'll embed the video just like
                  the library videos.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="vs-file">Video file</Label>
                <Input
                  id="vs-file"
                  type="file"
                  accept="video/*"
                  onChange={handleFileChange}
                />
                <p className="text-xs text-muted-foreground">
                  MP4, MOV, or WebM up to 200 MB. Your file is uploaded to
                  private storage and only visible to admins for review.
                </p>
                {file && (
                  <p className="text-xs text-muted-foreground">
                    Selected: {file.name} (
                    {(file.size / (1024 * 1024)).toFixed(1)} MB)
                  </p>
                )}
                {submitting && uploadPct > 0 && uploadPct < 100 && (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${uploadPct}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button asChild variant="outline">
                <Link to="/video-release" search={{ t: undefined }}>
                  <FileText className="mr-2 h-4 w-4" />
                  Video Release Form
                </Link>
              </Button>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  "Submit for review"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <MemberReleaseFormsCard />

        {/* My submissions */}
        <section>
          <h2 className="mb-4 font-heading text-xl font-bold">
            My submissions
          </h2>
          {!mine || mine.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
              <Video className="h-4 w-4" />
              You haven't submitted any videos yet.
            </div>
          ) : (
            <ul className="space-y-3">
              {mine.map((s) => (
                <SubmissionRow
                  key={s.id}
                  submission={s}
                  onDelete={() => handleDelete(s.id)}
                />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

function SubmissionRow({
  submission,
  onDelete,
}: {
  submission: VideoSubmission;
  onDelete: () => void;
}) {
  // Once an admin has reviewed the submission, show it as "Viewed" to the
  // member rather than the internal approved/rejected status.

  const statusBadge = (() => {
    if (submission.status === "approved")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
          <Check className="h-3 w-3" /> Viewed
        </span>
      );
    if (submission.status === "rejected")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
          <Check className="h-3 w-3" /> Viewed
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
        Pending review
      </span>
    );
  })();

  return (
    <li className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-medium">{submission.title}</p>
            {statusBadge}
            <span className="text-[11px] text-muted-foreground">
              {submission.sourceType === "youtube" ? "YouTube" : "File upload"}
            </span>
          </div>
          {submission.description && (
            <p className="text-xs text-muted-foreground">
              {submission.description}
            </p>
          )}
          {submission.memberNotes && submission.memberNotes.length > 0 && (
            <div className="mt-2 space-y-1.5">
              {submission.memberNotes.map((entry) => (
                <p
                  key={entry.updatedAt}
                  className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground"
                >
                  <span className="font-medium text-foreground">
                    Note from The Sharing System:
                  </span>{" "}
                  {entry.note}
                </p>
              ))}
            </div>
          )}
          <p className="mt-1 text-[11px] text-muted-foreground/70">
            {new Date(submission.createdAt).toLocaleDateString()}
          </p>
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 text-muted-foreground/50 transition-colors hover:text-destructive"
          aria-label="Delete submission"
          title="Delete submission"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}
