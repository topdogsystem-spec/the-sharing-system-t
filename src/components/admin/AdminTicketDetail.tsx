// The ticket detail / conversation view for the admin Support Portal.
// Split out of AdminSupportPortal so the parent file stays editable.
import { useState, useEffect } from "react";
import {
  Send,
  Trash2,
  UserCog,
  CheckCircle2,
  Loader2,
  ThumbsUp,
  Pencil,
  X,
  Check,
  CheckCheck,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  adminGetTicketReplies,
  adminReplyToTicket,
  adminAssignTicket,
  adminDeleteTicket,
  editMyReply,
} from "@/lib/support.functions";
import type {
  SupportTicketRow,
  SupportReplyRow,
  SupportTicketStatus,
} from "@/lib/support.functions";
import { Button } from "@/components/ui/button";
import { RichTextEditor } from "@/components/RichTextEditor";
import { MessageBody } from "@/components/MessageBody";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TicketCategoryBadge } from "@/components/TicketCategoryBadge";

type Admin = { id: string; name: string; chatColor: string | null };

const STATUS_STYLES: Record<
  SupportTicketStatus,
  { label: string; className: string }
> = {
  new: { label: "New", className: "bg-blue-100 text-blue-700" },
  assigned: { label: "Assigned", className: "bg-amber-100 text-amber-700" },
  resolved: { label: "Resolved", className: "bg-green-100 text-green-700" },
};

const cleanSubject = (s: string) =>
  s.replace(/^Contact Us\s*[—-]\s*/i, "").trim() || s;

const isHtmlEmpty = (html: string) => {
  // An image, video, or other media counts as content even with no text.
  if (/<(?:img|iframe|video|audio|source)[\s>]/i.test(html)) return false;
  return html.replace(/<[^>]*>/g, "").trim().length === 0;
};

export function AdminTicketDetail({
  ticket,
  admins,
  myUserId,
  onTicketsChanged,
}: {
  ticket: SupportTicketRow;
  admins: Admin[];
  myUserId: string | null;
  onTicketsChanged: () => void;
}) {
  const [replies, setReplies] = useState<SupportReplyRow[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  const fetchReplies = useServerFn(adminGetTicketReplies);
  const postReply = useServerFn(adminReplyToTicket);
  const postAssign = useServerFn(adminAssignTicket);
  const postDelete = useServerFn(adminDeleteTicket);
  const editReply = useServerFn(editMyReply);

  const loadReplies = async (ticketId: string) => {
    setLoadingReplies(true);
    try {
      setReplies(await fetchReplies({ data: { ticketId } }));
    } catch {
      toast.error("Could not load replies.");
    } finally {
      setLoadingReplies(false);
    }
  };

  // Load replies whenever the selected ticket changes.
  useEffect(() => {
    void loadReplies(ticket.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket.id]);

  const handleSendReply = async () => {
    if (isHtmlEmpty(replyBody)) return;
    setSending(true);
    try {
      await postReply({
        data: { ticketId: ticket.id, body: replyBody.trim() },
      });
      setReplyBody("");
      await loadReplies(ticket.id);
      onTicketsChanged();
      toast.success("Reply sent.");
    } catch {
      toast.error("Could not send reply.");
    } finally {
      setSending(false);
    }
  };

  const handleResolve = async () => {
    setSending(true);
    try {
      await postReply({
        data: {
          ticketId: ticket.id,
          body: isHtmlEmpty(replyBody) ? "Marked as resolved." : replyBody,
          newStatus: "resolved",
        },
      });
      setReplyBody("");
      await loadReplies(ticket.id);
      onTicketsChanged();
      toast.success("Ticket resolved.");
    } catch {
      toast.error("Could not resolve ticket.");
    } finally {
      setSending(false);
    }
  };

  const handleAssign = async (adminId: string) => {
    try {
      await postAssign({
        data: {
          ticketId: ticket.id,
          adminId: adminId === "unassigned" ? null : adminId,
        },
      });
      onTicketsChanged();
      toast.success("Ticket assigned.");
    } catch {
      toast.error("Could not assign ticket.");
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this ticket and all its replies?")) return;
    try {
      await postDelete({ data: { ticketId: ticket.id } });
      onTicketsChanged();
      toast.success("Ticket deleted.");
    } catch {
      toast.error("Could not delete ticket.");
    }
  };

  const startEditReply = (r: SupportReplyRow) => {
    setEditingReplyId(r.id);
    setEditDraft(r.body);
  };

  const cancelEditReply = () => {
    setEditingReplyId(null);
    setEditDraft("");
  };

  const saveEditReply = async (replyId: string) => {
    if (isHtmlEmpty(editDraft)) return;
    setEditSaving(true);
    try {
      await editReply({ data: { replyId, body: editDraft.trim() } });
      setEditingReplyId(null);
      setEditDraft("");
      await loadReplies(ticket.id);
      toast.success("Reply updated.");
    } catch {
      toast.error("Could not edit reply.");
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-border p-4">
        <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
          <div>
            <h3 className="font-heading text-base font-semibold">
              {cleanSubject(ticket.subject)}
            </h3>
            <p className="text-xs text-muted-foreground">
              From {ticket.authorName} · {ticket.authorEmail}
              {ticket.phone && ` · ${ticket.phone}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                STATUS_STYLES[ticket.status].className
              }`}
            >
              {STATUS_STYLES[ticket.status].label}
            </span>
            <TicketCategoryBadge category={ticket.category} />
            {ticket.assignedToName && (
              <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                {ticket.assignedToName}
              </span>
            )}
            {ticket.participantAdminNames?.map((name) => (
              <span
                key={name}
                className="rounded bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground"
              >
                {name}
              </span>
            ))}
            {ticket.userAcknowledged && (
              <span
                title="Member confirmed resolved"
                className="flex items-center gap-0.5 rounded bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-700"
              >
                <ThumbsUp className="h-3 w-3" />
                Acknowledged
              </span>
            )}
            <button
              onClick={handleDelete}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              title="Delete ticket"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        {/* Assign dropdown */}
        <div className="flex flex-wrap items-center gap-2">
          <UserCog className="h-3.5 w-3.5 text-muted-foreground" />
          <Select
            value={ticket.assignedTo ?? "unassigned"}
            onValueChange={handleAssign}
          >
            <SelectTrigger className="h-7 w-48 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {admins.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {ticket.assignedToName && (
            <span className="text-xs text-muted-foreground">
              → {ticket.assignedToName}
            </span>
          )}
        </div>
      </div>

      {/* Original message */}
      <div className="border-b border-border bg-muted/30 p-4">
        <p className="whitespace-pre-wrap text-sm">{ticket.message}</p>
      </div>

      {/* Replies */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 max-h-[50vh] lg:max-h-none">
        {loadingReplies ? (
          <div className="flex justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          replies.map((r) => {
            if (r.isResolution) {
              return (
                <div key={r.id} className="flex justify-center">
                  <div className="flex max-w-[90%] flex-col items-center rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-center text-sm text-green-700">
                    <CheckCircle2 className="mb-1 h-4 w-4 text-green-600" />
                    <MessageBody
                      body={r.body}
                      allowHtml
                      className="font-medium"
                    />
                    <p className="mt-1 text-[10px] text-green-600/70">
                      {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            }
            const isMine = r.authorId === myUserId;
            const color = r.authorColor;
            const isEditing = editingReplyId === r.id;
            return (
              <div
                key={r.id}
                className={`flex flex-col ${
                  r.authorRole === "admin" ? "items-end" : "items-start"
                }`}
              >
                {isEditing ? (
                  <div className="max-w-[80%] w-full">
                    <div
                      className={`rounded-lg p-2 ${
                        color
                          ? ""
                          : r.authorRole === "admin"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                      }`}
                      style={
                        color
                          ? { backgroundColor: color, color: "#ffffff" }
                          : undefined
                      }
                    >
                      <p className="mb-1 text-[10px] font-medium opacity-70">
                        {r.authorName}
                      </p>
                      <RichTextEditor
                        value={editDraft}
                        onChange={setEditDraft}
                        compact
                        placeholder="Edit your reply…"
                      />
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={cancelEditReply}
                        disabled={editSaving}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-black/10"
                        title="Cancel"
                      >
                        <X className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditReply(r.id)}
                        disabled={editSaving || isHtmlEmpty(editDraft)}
                        className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-black/10 disabled:opacity-40"
                        title="Save"
                      >
                        {editSaving ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                        color
                          ? ""
                          : r.authorRole === "admin"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                      }`}
                      style={
                        color
                          ? { backgroundColor: color, color: "#ffffff" }
                          : undefined
                      }
                    >
                      <p className="mb-1 text-[10px] font-medium opacity-70">
                        {r.authorName}
                      </p>
                      <MessageBody
                        body={r.body}
                        allowHtml={r.authorRole === "admin"}
                      />
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 pl-1">
                      <p className="text-[10px] opacity-60">
                        {new Date(r.createdAt).toLocaleString()}
                        {r.editedAt && (
                          <span className="ml-1 italic opacity-50">
                            (edited)
                          </span>
                        )}
                      </p>
                      {r.authorRole === "admin" && r.seenByUser && (
                        <span
                          className="flex items-center gap-0.5 text-[10px] font-medium text-green-600 dark:text-green-400"
                          title="The member has opened this reply"
                        >
                          <CheckCheck className="h-3 w-3" />
                          Seen
                        </span>
                      )}
                      {isMine && !r.isResolution && (
                        <button
                          type="button"
                          onClick={() => startEditReply(r)}
                          className="text-[10px] opacity-50 transition-opacity hover:opacity-100"
                          title="Edit reply"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Reply composer */}
      <div className="border-t border-border p-3">
        <div className="mb-2">
          <RichTextEditor
            value={replyBody}
            onChange={setReplyBody}
            placeholder="Type your reply…"
            compact
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
          {ticket.status !== "resolved" ? (
            <Button
              size="sm"
              variant="outline"
              onClick={handleResolve}
              disabled={sending}
              className="gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              Mark as Resolved
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">
              Ticket is resolved.
            </span>
          )}
          <Button
            size="sm"
            onClick={handleSendReply}
            disabled={sending || isHtmlEmpty(replyBody)}
            className="gap-1.5"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Send Reply
          </Button>
        </div>
      </div>
    </div>
  );
}
