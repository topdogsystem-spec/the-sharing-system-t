// Right-panel detail view for a selected video submission. Shows the inline
// video preview (YouTube embed or uploaded file via signed URL), full
// submission metadata, reviewer badge, and all action controls: thumbs
// up/down (approve/reject with comment forms), note editors, download, and
// delete confirmation. Thumbs and the two note editors are fully independent:
// each one opens and closes on its own without affecting the others.

import {
  Youtube,
  Upload,
  Check,
  X,
  Download,
  Trash2,
  Loader2,
  MessageSquare,
  Mail,
  ThumbsUp,
  ThumbsDown,
  Video,
  FileCheck2,
} from "lucide-react";
import type { VideoSubmission } from "@/lib/video-submissions.server";
import { Button } from "@/components/ui/button";

export type NoteType = "admin" | "member";

export type DetailState = {
  busyId: string | null;
  previewUrl: string | null;
  previewLoading: boolean;
  approvingId: string | null;
  approveNotes: string;
  approveUserNotes: string;
  rejectingId: string | null;
  rejectNotes: string;
  rejectUserNotes: string;
  editingAdminNoteId: string | null;
  adminNoteValue: string;
  editingMemberNoteId: string | null;
  memberNoteValue: string;
  pendingDelete: string | null;
};

type Props = {
  submission: VideoSubmission;
  state: DetailState;
  onDownload: (id: string) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onSaveNotes: (s: VideoSubmission, type: NoteType) => void;
  onToggleNoteEditor: (s: VideoSubmission, type: NoteType) => void;
  onCloseNoteEditor: (type: NoteType) => void;
  setNoteValue: (type: NoteType, v: string) => void;
  onDelete: (id: string) => void;
  setApproveNotes: (v: string) => void;
  setApproveUserNotes: (v: string) => void;
  setApprovingId: (v: string | null) => void;
  setRejectNotes: (v: string) => void;
  setRejectUserNotes: (v: string) => void;
  setRejectingId: (v: string | null) => void;
  setPendingDelete: (v: string | null) => void;
};

export function VideoSubmissionDetail({
  submission: s,
  state,
  onDownload,
  onApprove,
  onReject,
  onSaveNotes,
  onToggleNoteEditor,
  onCloseNoteEditor,
  setNoteValue,
  onDelete,
  setApproveNotes,
  setApproveUserNotes,
  setApprovingId,
  setRejectNotes,
  setRejectUserNotes,
  setRejectingId,
  setPendingDelete,
}: Props) {
  return (
    <div className="space-y-4 p-4">
      {/* Video preview */}
      <div className="overflow-hidden rounded-lg border border-border bg-black">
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
        ) : state.previewLoading ? (
          <div className="flex aspect-video w-full items-center justify-center text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : state.previewUrl ? (
          <video
            className="aspect-video w-full"
            src={state.previewUrl}
            controls
          />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center text-sm text-muted-foreground">
            No playable file found.
          </div>
        )}
      </div>

      {/* Submission details */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base font-medium">{s.title}</p>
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
          {s.hasSignedRelease && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary"
              title="This member has a signed Video Release Form on file"
            >
              <FileCheck2 className="h-3 w-3" /> Signed release on file
            </span>
          )}
        </div>
        {s.description && (
          <p className="text-sm text-muted-foreground">{s.description}</p>
        )}
        <p className="text-[11px] text-muted-foreground/70">
          {s.submitterName ?? "Unknown member"} ·{" "}
          {new Date(s.createdAt).toLocaleDateString()}
        </p>
        {s.youtubeId && (
          <a
            href={`https://youtube.com/watch?v=${s.youtubeId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-block text-xs text-primary hover:underline"
          >
            Open on YouTube ↗
          </a>
        )}
        {s.fileName && (
          <p className="text-[11px] text-muted-foreground/70">
            File: {s.fileName}
            {s.fileSize
              ? ` · ${(s.fileSize / (1024 * 1024)).toFixed(1)} MB`
              : ""}
          </p>
        )}
        {s.adminNoteEntries && s.adminNoteEntries.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-primary">Admin Comments:</p>
            {s.adminNoteEntries.map((entry) => (
              <p
                key={entry.adminUserId}
                className="text-xs text-muted-foreground"
              >
                <span className="font-medium text-foreground">
                  {entry.adminName}
                </span>{" "}
                <span className="text-muted-foreground/70">
                  · {new Date(entry.updatedAt).toLocaleDateString()}
                </span>
                : {entry.note}
              </p>
            ))}
          </div>
        )}
        {s.memberNotes && s.memberNotes.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-primary">Notes to Member:</p>
            {s.memberNotes.map((entry) => (
              <p
                key={entry.adminUserId ?? entry.updatedAt}
                className="text-xs text-muted-foreground"
              >
                <span className="font-medium text-foreground">
                  {entry.adminName}
                </span>{" "}
                <span className="text-muted-foreground/70">
                  · {new Date(entry.updatedAt).toLocaleDateString()}
                </span>
                : {entry.note}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        {s.sourceType === "upload" && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onDownload(s.id)}
            disabled={state.busyId === s.id}
          >
            <Download className="mr-1 h-3.5 w-3.5" />
            Download
          </Button>
        )}
        <button
          type="button"
          title="Approve"
          onClick={() => {
            setApprovingId(s.id);
            setApproveNotes("");
            setApproveUserNotes("");
            setRejectingId(null);
          }}
          disabled={state.busyId === s.id}
          className={`rounded-md border p-2 transition-colors disabled:opacity-50 ${
            s.status === "approved"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-primary hover:bg-primary/10"
          }`}
        >
          <ThumbsUp className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Reject"
          onClick={() => {
            setRejectingId(s.id);
            setRejectNotes("");
            setRejectUserNotes("");
            setApprovingId(null);
          }}
          disabled={state.busyId === s.id}
          className={`rounded-md border p-2 transition-colors disabled:opacity-50 ${
            s.status === "rejected"
              ? "border-destructive bg-destructive text-destructive-foreground"
              : "border-border text-destructive hover:bg-destructive/10"
          }`}
        >
          <ThumbsDown className="h-4 w-4" />
        </button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onToggleNoteEditor(s, "admin")}
          disabled={state.busyId === s.id}
        >
          <MessageSquare className="mr-1 h-3.5 w-3.5" />
          Admin Comments
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onToggleNoteEditor(s, "member")}
          disabled={state.busyId === s.id}
        >
          <Mail className="mr-1 h-3.5 w-3.5" />
          Note to Member
        </Button>
      </div>

      {/* Approve note inline form */}
      {state.approvingId === s.id && (
        <div className="space-y-3 rounded-md border border-border bg-secondary/40 p-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Note to member (optional, visible to them)
            </label>
            <textarea
              value={state.approveUserNotes}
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
              value={state.approveNotes}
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
              onClick={() => onApprove(s.id)}
              disabled={state.busyId === s.id}
            >
              <Check className="mr-1 h-3.5 w-3.5" />
              Confirm approve
            </Button>
          </div>
        </div>
      )}

      {/* Reject note inline form */}
      {state.rejectingId === s.id && (
        <div className="space-y-3 rounded-md border border-border bg-secondary/40 p-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Note to member (optional, visible to them)
            </label>
            <textarea
              value={state.rejectUserNotes}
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
              value={state.rejectNotes}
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
              onClick={() => onReject(s.id)}
              disabled={state.busyId === s.id}
            >
              Confirm reject
            </Button>
          </div>
        </div>
      )}

      {/* Admin Comments inline editor (independent) */}
      {state.editingAdminNoteId === s.id && (
        <div className="space-y-3 rounded-md border border-border bg-secondary/40 p-3">
          <label className="block text-xs font-medium text-muted-foreground">
            Your Admin Comments (internal — other admins can read them, but only
            you can edit yours)
          </label>
          <textarea
            value={state.adminNoteValue}
            onChange={(e) => setNoteValue("admin", e.target.value)}
            maxLength={1000}
            rows={3}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="Internal context for other admins…"
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onCloseNoteEditor("admin")}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onSaveNotes(s, "admin")}
              disabled={state.busyId === s.id}
            >
              <Check className="mr-1 h-3.5 w-3.5" />
              Save
            </Button>
          </div>
        </div>
      )}

      {/* Note to Member inline editor (independent) */}
      {state.editingMemberNoteId === s.id && (
        <div className="space-y-3 rounded-md border border-border bg-secondary/40 p-3">
          <label className="block text-xs font-medium text-muted-foreground">
            Your Note to Member (visible to the member — other admins can read
            it, but only you can edit yours)
          </label>
          <textarea
            value={state.memberNoteValue}
            onChange={(e) => setNoteValue("member", e.target.value)}
            maxLength={1000}
            rows={3}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="Message the member will see about their video…"
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onCloseNoteEditor("member")}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onSaveNotes(s, "member")}
              disabled={state.busyId === s.id}
            >
              <Check className="mr-1 h-3.5 w-3.5" />
              Save
            </Button>
          </div>
        </div>
      )}

      {/* Delete confirm inline */}
      {state.pendingDelete === s.id && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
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
              onClick={() => onDelete(s.id)}
              disabled={state.busyId === s.id}
              className="border-destructive text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function EmptyDetail() {
  return (
    <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-muted-foreground lg:min-h-[520px]">
      <Video className="mb-3 h-10 w-10" />
      <p className="text-sm">Select a submission to review.</p>
    </div>
  );
}

export function StatusBadge({ status }: { status: VideoSubmission["status"] }) {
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
