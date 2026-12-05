// Admin review panel for member-submitted videos. Lists submissions, lets
// admins approve/reject, preview videos inline (YouTube embed or uploaded
// file via signed URL), download uploaded files, and delete submissions +
// their stored files.

import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Video,
  Youtube,
  Upload,
  Check,
  X,
  Download,
  Trash2,
  Loader2,
  Play,
  Eye,
  MessageSquare,
  Mail,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import { toast } from "sonner";

import {
  adminDeleteVideoSubmission,
  adminDownloadVideoSubmission,
  adminListVideoSubmissions,
  adminSetVideoSubmissionStatus,
  adminUpdateVideoSubmissionNotes,
} from "@/lib/video-submissions.functions";
import type { VideoSubmission } from "@/lib/video-submissions.server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Filter = "pending" | "approved" | "rejected" | undefined;

export function VideoSubmissionsAdmin() {
  const listFn = useServerFn(adminListVideoSubmissions);
  const setStatusFn = useServerFn(adminSetVideoSubmissionStatus);
  const downloadFn = useServerFn(adminDownloadVideoSubmission);
  const deleteFn = useServerFn(adminDeleteVideoSubmission);
  const updateNotesFn = useServerFn(adminUpdateVideoSubmissionNotes);
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<Filter>(undefined);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState("");
  const [rejectUserNotes, setRejectUserNotes] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approveNotes, setApproveNotes] = useState("");
  const [approveUserNotes, setApproveUserNotes] = useState("");
  // Inline preview: the id of the submission currently being previewed.
  const [previewId, setPreviewId] = useState<string | null>(null);
  // Signed URL for an uploaded-file preview (fetched on demand).
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  // Note editor: lets admins view & edit the internal admin note or the
  // member-facing note at any time — not just during approve/reject.
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotesType, setEditingNotesType] = useState<"admin" | "member">(
    "admin",
  );
  const [editNotesValue, setEditNotesValue] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-video-submissions", filter],
    queryFn: () => listFn({ data: { status: filter } }),
  });

  const refresh = () =>
    void queryClient.invalidateQueries({
      queryKey: ["admin-video-submissions"],
    });

  const handleApprove = async (id: string) => {
    setBusyId(id);
    try {
      await setStatusFn({
        data: {
          id,
          status: "approved",
          adminNotes: approveNotes || undefined,
          userNotes: approveUserNotes || undefined,
        },
      });
      toast.success("Submission approved.");
      setApprovingId(null);
      setApproveNotes("");
      setApproveUserNotes("");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setBusyId(id);
    try {
      await setStatusFn({
        data: {
          id,
          status: "rejected",
          adminNotes: rejectNotes || undefined,
          userNotes: rejectUserNotes || undefined,
        },
      });
      toast.success("Submission rejected.");
      setRejectingId(null);
      setRejectNotes("");
      setRejectUserNotes("");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (id: string) => {
    setBusyId(id);
    try {
      const result = await downloadFn({ data: { id } });
      if (!result) {
        toast.error("No downloadable file for this submission.");
        return;
      }
      // Open the signed URL in a new tab; the download param triggers a file
      // download rather than inline playback.
      window.open(result.url, "_blank");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteFn({ data: { id } });
      toast.success("Submission deleted.");
      setPendingDelete(null);
      if (previewId === id) {
        setPreviewId(null);
        setPreviewUrl(null);
      }
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyId(null);
    }
  };

  // Open the inline preview for a submission. For YouTube submissions we
  // embed the video directly; for uploads we fetch a short-lived signed URL
  // and render a <video> element.
  const handlePreview = async (s: VideoSubmission) => {
    if (previewId === s.id) {
      // Toggle off.
      setPreviewId(null);
      setPreviewUrl(null);
      return;
    }
    setPreviewId(s.id);
    setPreviewUrl(null);
    if (s.sourceType === "upload") {
      setPreviewLoading(true);
      try {
        const result = await downloadFn({ data: { id: s.id } });
        if (result) setPreviewUrl(result.url);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not load video.",
        );
        setPreviewId(null);
      } finally {
        setPreviewLoading(false);
      }
    }
  };

  const openNoteEditor = (s: VideoSubmission, type: "admin" | "member") => {
    setEditingNotesId(s.id);
    setEditingNotesType(type);
    setEditNotesValue(
      type === "admin" ? (s.adminNotes ?? "") : (s.userNotes ?? ""),
    );
    setApprovingId(null);
    setRejectingId(null);
    setPreviewId(null);
    setPreviewUrl(null);
  };

  const handleSaveNotes = async (s: VideoSubmission) => {
    setBusyId(s.id);
    try {
      await updateNotesFn({
        data: {
          id: s.id,
          adminNotes:
            editingNotesType === "admin" ? editNotesValue : s.adminNotes,
          userNotes:
            editingNotesType === "member" ? editNotesValue : s.userNotes,
        },
      });
      toast.success("Notes updated.");
      setEditingNotesId(null);
      setEditNotesValue("");
      refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update notes.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const submissions = data ?? [];

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="font-heading text-lg flex items-center gap-2">
          <Video className="h-5 w-5 text-primary" />
          Member Video Submissions
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Review videos members have submitted. Preview inline, approve, reject,
          download uploaded files for re-upload to YouTube, then delete the file
          from storage.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filter pills */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              [undefined, "All"],
              ["pending", "Pending"],
              ["approved", "Approved"],
              ["rejected", "Rejected"],
            ] as [Filter, string][]
          ).map(([value, label]) => (
            <button
              key={label}
              onClick={() => setFilter(value)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === value
                  ? "bg-primary text-primary-foreground"
                  : "bg-primary/10 text-primary hover:bg-primary/20"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading submissions…
          </div>
        ) : submissions.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
            <Video className="h-4 w-4" />
            No submissions in this view.
          </div>
        ) : (
          <ul className="space-y-3">
            {submissions.map((s) => (
              <li
                key={s.id}
                className="rounded-lg border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium">{s.title}</p>
                      <StatusBadge status={s.status} />
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        {s.sourceType === "youtube" ? (
                          <>
                            <Youtube className="h-3 w-3" /> YouTube
                          </>
                        ) : (
                          <>
                            <Upload className="h-3 w-3" /> File upload
                          </>
                        )}
                      </span>
                    </div>
                    {s.description && (
                      <p className="text-xs text-muted-foreground">
                        {s.description}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-muted-foreground/70">
                      {s.submitterName ?? "Unknown member"} ·{" "}
                      {new Date(s.createdAt).toLocaleDateString()}
                    </p>
                    {/* Reviewer attribution — shown once an admin has
                        approved or rejected this submission. Rendered as a
                        colored badge so it stands out to other admins. */}
                    {s.status !== "pending" && s.reviewerName && (
                      <span
                        className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          s.status === "approved"
                            ? "bg-primary/15 text-primary"
                            : "bg-destructive/15 text-destructive"
                        }`}
                      >
                        <span className="font-semibold">
                          {s.status === "approved" ? "Approved" : "Rejected"}
                        </span>
                        <span className="opacity-80">by {s.reviewerName}</span>
                        {s.reviewedAt && (
                          <span className="opacity-60">
                            · {new Date(s.reviewedAt).toLocaleDateString()}
                          </span>
                        )}
                      </span>
                    )}
                    {s.youtubeId && (
                      <a
                        href={`https://youtube.com/watch?v=${s.youtubeId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-xs text-primary hover:underline"
                      >
                        Open on YouTube ↗
                      </a>
                    )}
                    {s.fileName && (
                      <p className="mt-1 text-[11px] text-muted-foreground/70">
                        File: {s.fileName}
                        {s.fileSize
                          ? ` · ${(s.fileSize / (1024 * 1024)).toFixed(1)} MB`
                          : ""}
                      </p>
                    )}
                    {s.adminNotes && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span className="font-medium text-primary">
                          Admin Comments:
                        </span>{" "}
                        {s.adminNotes}
                      </p>
                    )}
                    {s.userNotes && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span className="font-medium text-primary">
                          Note to Member:
                        </span>{" "}
                        {s.userNotes}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handlePreview(s)}
                      disabled={busyId === s.id}
                    >
                      {previewId === s.id ? (
                        <>
                          <Eye className="mr-1 h-3.5 w-3.5" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Play className="mr-1 h-3.5 w-3.5" />
                          Preview
                        </>
                      )}
                    </Button>
                    {s.sourceType === "upload" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownload(s.id)}
                        disabled={busyId === s.id}
                      >
                        <Download className="mr-1 h-3.5 w-3.5" />
                        Download
                      </Button>
                    )}
                    {s.status !== "approved" && (
                      <button
                        type="button"
                        title="Approve"
                        onClick={() => {
                          setPreviewId(null);
                          setPreviewUrl(null);
                          setApprovingId(s.id);
                          setApproveNotes("");
                          setApproveUserNotes("");
                        }}
                        disabled={busyId === s.id}
                        className="rounded-md border border-border p-2 text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                      >
                        <ThumbsUp className="h-4 w-4" />
                      </button>
                    )}
                    {s.status !== "rejected" && (
                      <button
                        type="button"
                        title="Reject"
                        onClick={() => {
                          setPreviewId(null);
                          setPreviewUrl(null);
                          setRejectingId(s.id);
                          setRejectNotes("");
                          setRejectUserNotes("");
                        }}
                        disabled={busyId === s.id}
                        className="rounded-md border border-border p-2 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                      >
                        <ThumbsDown className="h-4 w-4" />
                      </button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openNoteEditor(s, "admin")}
                      disabled={busyId === s.id}
                    >
                      <MessageSquare className="mr-1 h-3.5 w-3.5" />
                      Admin Comments
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openNoteEditor(s, "member")}
                      disabled={busyId === s.id}
                    >
                      <Mail className="mr-1 h-3.5 w-3.5" />
                      Note to Member
                    </Button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(s.id)}
                      disabled={busyId === s.id}
                      className="rounded-md p-1.5 text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                      aria-label="Delete submission"
                      title="Delete submission and its file"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Inline preview */}
                {previewId === s.id && (
                  <div className="mt-3 overflow-hidden rounded-lg border border-border bg-black">
                    {s.sourceType === "youtube" && s.youtubeId ? (
                      <div className="aspect-video w-full">
                        <iframe
                          className="h-full w-full"
                          src={`https://www.youtube.com/embed/${s.youtubeId}`}
                          title={s.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : previewLoading ? (
                      <div className="flex aspect-video w-full items-center justify-center text-muted-foreground">
                        <Loader2 className="h-6 w-6 animate-spin" />
                      </div>
                    ) : previewUrl ? (
                      <video
                        className="aspect-video w-full"
                        src={previewUrl}
                        controls
                        autoPlay
                      />
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center text-sm text-muted-foreground">
                        No playable file found.
                      </div>
                    )}
                  </div>
                )}

                {/* Approve note inline form */}
                {approvingId === s.id && (
                  <div className="mt-3 rounded-md border border-border bg-secondary/40 p-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">
                        Note to member (optional, visible to them)
                      </label>
                      <textarea
                        value={approveUserNotes}
                        onChange={(e) => setApproveUserNotes(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        placeholder="e.g. Great video — approved and added to the library!"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">
                        Internal note (optional, admins only)
                      </label>
                      <textarea
                        value={approveNotes}
                        onChange={(e) => setApproveNotes(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        placeholder="e.g. Internal context for other admins."
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setApprovingId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleApprove(s.id)}
                        disabled={busyId === s.id}
                      >
                        <Check className="mr-1 h-3.5 w-3.5" />
                        Confirm approve
                      </Button>
                    </div>
                  </div>
                )}

                {/* Reject note inline form */}
                {rejectingId === s.id && (
                  <div className="mt-3 rounded-md border border-border bg-secondary/40 p-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">
                        Note to member (optional, visible to them)
                      </label>
                      <textarea
                        value={rejectUserNotes}
                        onChange={(e) => setRejectUserNotes(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        placeholder="e.g. Please re-record in landscape mode."
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">
                        Internal note (optional, admins only)
                      </label>
                      <textarea
                        value={rejectNotes}
                        onChange={(e) => setRejectNotes(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        placeholder="e.g. Internal context for other admins."
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setRejectingId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReject(s.id)}
                        disabled={busyId === s.id}
                      >
                        Confirm reject
                      </Button>
                    </div>
                  </div>
                )}

                {/* Notes editor inline form — lets admins view & edit the
                    internal admin note or the member-facing note at any time. */}
                {editingNotesId === s.id && (
                  <div className="mt-3 rounded-md border border-border bg-secondary/40 p-3 space-y-3">
                    <label className="block text-xs font-medium text-muted-foreground">
                      {editingNotesType === "admin"
                        ? "Admin Comments (internal, admins only)"
                        : "Note to Member (visible to them)"}
                    </label>
                    <textarea
                      value={editNotesValue}
                      onChange={(e) => setEditNotesValue(e.target.value)}
                      maxLength={1000}
                      rows={3}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      placeholder={
                        editingNotesType === "admin"
                          ? "Internal context for other admins…"
                          : "Message the member will see about their video…"
                      }
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingNotesId(null);
                          setEditNotesValue("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSaveNotes(s)}
                        disabled={busyId === s.id}
                      >
                        <Check className="mr-1 h-3.5 w-3.5" />
                        Save
                      </Button>
                    </div>
                  </div>
                )}

                {/* Delete confirm inline */}
                {pendingDelete === s.id && (
                  <div className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3">
                    <p className="mb-2 text-xs text-muted-foreground">
                      Delete this submission
                      {s.sourceType === "upload"
                        ? " and remove its file from storage"
                        : ""}
                      ? This cannot be undone.
                    </p>
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPendingDelete(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDelete(s.id)}
                        disabled={busyId === s.id}
                        className="border-destructive text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: VideoSubmission["status"] }) {
  if (status === "approved")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
        <Check className="h-3 w-3" /> Approved
      </span>
    );
  if (status === "rejected")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-destructive">
        <X className="h-3 w-3" /> Rejected
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
      Pending
    </span>
  );
}
