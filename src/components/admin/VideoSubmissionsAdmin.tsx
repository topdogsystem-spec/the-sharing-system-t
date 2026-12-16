// Admin review panel for member-submitted videos. Two-panel layout mirroring
// the Support Portal: a scrollable submission list on the left and a detail
// panel on the right with inline video preview, approve/reject (thumbs),
// notes editing, download, and delete.

import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Video,
  Youtube,
  Upload,
  Loader2,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  FileCheck2,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";

import {
  adminDeleteVideoSubmission,
  adminDownloadVideoSubmission,
  adminListVideoSubmissions,
  adminMarkVideoCommentsSeen,
  adminSetVideoSubmissionStatus,
  adminUpdateVideoSubmissionNotes,
} from "@/lib/video-submissions.functions";
import type { VideoSubmission } from "@/lib/video-submissions.server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  VideoSubmissionDetail,
  EmptyDetail,
  StatusBadge,
  type DetailState,
  type NoteType,
} from "@/components/admin/VideoSubmissionDetail";

type Filter = "pending" | "approved" | "rejected" | undefined;

export function VideoSubmissionsAdmin({
  onCommentsSeen,
}: {
  /** Called once this admin has opened the tab, so the parent can clear the
   *  comment badge it renders on the Videos tab. */
  onCommentsSeen?: () => void;
} = {}) {
  const listFn = useServerFn(adminListVideoSubmissions);
  const setStatusFn = useServerFn(adminSetVideoSubmissionStatus);
  const downloadFn = useServerFn(adminDownloadVideoSubmission);
  const deleteFn = useServerFn(adminDeleteVideoSubmission);
  const updateNotesFn = useServerFn(adminUpdateVideoSubmissionNotes);
  const markSeenFn = useServerFn(adminMarkVideoCommentsSeen);
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<Filter>(undefined);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  // Admin Comments and Note to Member are independent editors: each has its
  // own open-submission id and draft value, so both can be open at once.
  const [editingAdminNoteId, setEditingAdminNoteId] = useState<string | null>(
    null,
  );
  const [adminNoteValue, setAdminNoteValue] = useState("");
  const [editingMemberNoteId, setEditingMemberNoteId] = useState<string | null>(
    null,
  );
  const [memberNoteValue, setMemberNoteValue] = useState("");

  // gcTime 0: drop cached rows when leaving the page. Admin Comments are
  // per-admin, so cached data from one account (e.g. before impersonating
  // another admin) must never be shown to a different signed-in account.
  const { data, isLoading } = useQuery({
    queryKey: ["admin-video-submissions", filter],
    queryFn: () => listFn({ data: { status: filter } }),
    gcTime: 0,
  });

  const refresh = () =>
    void queryClient.invalidateQueries({
      queryKey: ["admin-video-submissions"],
    });

  // Keep the comment badge on the Admin / Videos menu items in step with the
  // comments saved or removed here.
  const refreshCommentBadge = () =>
    void queryClient.invalidateQueries({ queryKey: ["admin-video-comments"] });

  // Opening the Videos tab counts as having seen the other admins' comments,
  // so the comment badge clears here and in the header. Comments left after
  // this moment still light it back up.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await markSeenFn();
        if (cancelled) return;
        refreshCommentBadge();
        onCommentsSeen?.();
      } catch {
        // Non-blocking — the badge simply stays until the next visit.
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submissions = data ?? [];
  const selected = submissions.find((s) => s.id === selectedId) ?? null;

  // Auto-load the preview when the selected submission changes.
  useEffect(() => {
    if (!selected) {
      setPreviewUrl(null);
      return;
    }
    setPreviewUrl(null);
    if (selected.sourceType === "upload") {
      let cancelled = false;
      setPreviewLoading(true);
      (async () => {
        try {
          const result = await downloadFn({ data: { id: selected.id } });
          if (!cancelled && result) setPreviewUrl(result.url);
        } catch {
          // Non-blocking — the panel shows a fallback message.
        } finally {
          if (!cancelled) setPreviewLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [selectedId, selected?.id, selected?.sourceType]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-select the first submission so the right panel isn't empty, and
  // keep selection valid when the filter changes.
  useEffect(() => {
    if (submissions.length === 0) return;
    if (!selectedId || !submissions.some((s) => s.id === selectedId)) {
      setSelectedId(submissions[0].id);
    }
  }, [submissions, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Thumbs up/down save the decision immediately — no comment required.
  const handleApprove = async (id: string) => {
    setBusyId(id);
    try {
      await setStatusFn({ data: { id, status: "approved" } });
      toast.success("Submission approved.");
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
      await setStatusFn({ data: { id, status: "rejected" } });
      toast.success("Submission rejected.");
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
      if (selectedId === id) {
        setSelectedId(null);
        setPreviewUrl(null);
      }
      refresh();
      refreshCommentBadge();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyId(null);
    }
  };

  // Opens the note editor pre-filled with the saved value; clicking the same
  // button again closes it. Does not touch the thumbs forms or the other note.
  const toggleNoteEditor = (s: VideoSubmission, type: NoteType) => {
    if (type === "admin") {
      if (editingAdminNoteId === s.id) {
        setEditingAdminNoteId(null);
        return;
      }
      setEditingAdminNoteId(s.id);
      setAdminNoteValue(s.myAdminNote ?? "");
    } else {
      if (editingMemberNoteId === s.id) {
        setEditingMemberNoteId(null);
        return;
      }
      setEditingMemberNoteId(s.id);
      // Notes to Member are a thread, so the box always starts empty — the
      // admin writes a fresh message instead of editing the last one.
      setMemberNoteValue("");
    }
  };

  const closeNoteEditor = (type: NoteType) => {
    if (type === "admin") setEditingAdminNoteId(null);
    else setEditingMemberNoteId(null);
  };

  const setNoteValue = (type: NoteType, v: string) => {
    if (type === "admin") setAdminNoteValue(v);
    else setMemberNoteValue(v);
  };

  const handleSaveNotes = async (s: VideoSubmission, type: NoteType) => {
    const value = type === "admin" ? adminNoteValue : memberNoteValue;
    if (type === "member" && !value.trim()) {
      toast.error("Write a note before sending it.");
      return;
    }
    setBusyId(s.id);
    try {
      await updateNotesFn({
        data: {
          id: s.id,
          // Only send the note field being saved; the other is left
          // `undefined` so the server skips it entirely.
          adminNotes: type === "admin" ? value : undefined,
          userNotes: type === "member" ? value : undefined,
        },
      });
      if (type === "member") {
        // Notes to Member are a thread: clear the box and keep the editor
        // open so the admin can send another message straight away.
        toast.success("Note sent to the member.");
        setMemberNoteValue("");
      } else {
        toast.success("Notes updated.");
        closeNoteEditor(type);
      }
      refresh();
      refreshCommentBadge();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update notes.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const detailState: DetailState = {
    busyId,
    previewUrl,
    previewLoading,
    editingAdminNoteId,
    adminNoteValue,
    editingMemberNoteId,
    memberNoteValue,
    pendingDelete,
  };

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
          <div className="grid gap-4 lg:grid-cols-[340px_1fr] max-lg:grid-cols-1">
            {/* ── Left: submission list ── */}
            <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1 lg:max-h-[520px]">
              {submissions.map((s) => {
                const isSelected = s.id === selectedId;
                // How many admins have left an Admin Comment on this video.
                const adminCommentCount = s.adminNoteEntries?.length ?? 0;
                return (
                  <div
                    key={s.id}
                    className={`flex items-start gap-2 rounded-lg border p-3 transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(s.id);
                        setEditingAdminNoteId(null);
                        setEditingMemberNoteId(null);
                        setPendingDelete(null);
                      }}
                      className="flex-1 text-left"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="flex flex-wrap items-center gap-1.5">
                          {s.status === "approved" ? (
                            <ThumbsUp className="h-3.5 w-3.5 text-primary" />
                          ) : s.status === "rejected" ? (
                            <ThumbsDown className="h-3.5 w-3.5 text-destructive" />
                          ) : (
                            <StatusBadge status={s.status} />
                          )}
                          {s.status !== "pending" && s.reviewerName && (
                            <span className="truncate text-[10px] text-muted-foreground/70">
                              {s.reviewerName}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            {s.sourceType === "youtube" ? (
                              <Youtube className="h-3 w-3" />
                            ) : (
                              <Upload className="h-3 w-3" />
                            )}
                          </span>
                          {s.hasSignedRelease && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary"
                              title="This member has a signed Video Release Form on file"
                            >
                              <FileCheck2 className="h-3 w-3" /> Release
                            </span>
                          )}
                          {/* Number badge: how many admins have commented on
                              this video. Appears as soon as a comment is saved. */}
                          {adminCommentCount > 0 && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-primary"
                              title={`${adminCommentCount} admin comment${adminCommentCount === 1 ? "" : "s"} on this video`}
                            >
                              <MessageSquare className="h-3 w-3" />
                              {adminCommentCount}
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(s.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="truncate text-sm font-medium">{s.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {s.submitterName ?? "Unknown member"}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(s.id);
                        setPendingDelete(s.id);
                        setEditingAdminNoteId(null);
                        setEditingMemberNoteId(null);
                      }}
                      disabled={busyId === s.id}
                      className="mt-0.5 rounded-md p-1 text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                      aria-label="Delete submission"
                      title="Delete submission and its file"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* ── Right: detail panel ── */}
            <div className="rounded-lg border border-border min-h-[300px] lg:min-h-[520px]">
              {selected ? (
                <VideoSubmissionDetail
                  submission={selected}
                  state={detailState}
                  onDownload={handleDownload}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  onSaveNotes={handleSaveNotes}
                  onToggleNoteEditor={toggleNoteEditor}
                  onCloseNoteEditor={closeNoteEditor}
                  setNoteValue={setNoteValue}
                  onDelete={handleDelete}
                  setPendingDelete={setPendingDelete}
                />
              ) : (
                <EmptyDetail />
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
