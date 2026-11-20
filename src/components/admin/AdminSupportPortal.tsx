import { useState, useEffect } from "react";
import {
  MessageSquare,
  Send,
  Trash2,
  UserCog,
  CheckCircle2,
  Inbox,
  Loader2,
  ThumbsUp,
  Pencil,
  X,
  Check,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  adminGetTickets,
  adminGetTicketReplies,
  adminReplyToTicket,
  adminAssignTicket,
  adminDeleteTicket,
  adminGetAdminList,
  editMyReply,
} from "@/lib/support.functions";
import type {
  SupportTicketRow,
  SupportReplyRow,
  SupportTicketStatus,
} from "@/lib/support.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RichTextEditor } from "@/components/RichTextEditor";
import { MessageBody } from "@/components/MessageBody";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminChatTab } from "@/components/admin/AdminChatTab";

type Admin = { id: string; name: string; chatColor: string | null };

const STATUS_STYLES: Record<
  SupportTicketStatus,
  { label: string; className: string }
> = {
  new: { label: "New", className: "bg-blue-100 text-blue-700" },
  assigned: { label: "Assigned", className: "bg-amber-100 text-amber-700" },
  resolved: { label: "Resolved", className: "bg-green-100 text-green-700" },
};

// Contact Us is the only ticket source, so strip the redundant prefix.
const cleanSubject = (s: string) =>
  s.replace(/^Contact Us\s*[—-]\s*/i, "").trim() || s;

const isHtmlEmpty = (html: string) =>
  html.replace(/<[^>]*>/g, "").trim().length === 0;

export function AdminSupportPortal({
  initialUnreadChat = 0,
  onChatRead,
}: {
  initialUnreadChat?: number;
  onChatRead?: () => void;
}) {
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replies, setReplies] = useState<SupportReplyRow[]>([]);
  const [replyBody, setReplyBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState<"all" | SupportTicketStatus>("all");
  const [search, setSearch] = useState("");
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  const fetchTickets = useServerFn(adminGetTickets);
  const fetchReplies = useServerFn(adminGetTicketReplies);
  const fetchAdmins = useServerFn(adminGetAdminList);
  const postReply = useServerFn(adminReplyToTicket);
  const postAssign = useServerFn(adminAssignTicket);
  const postDelete = useServerFn(adminDeleteTicket);
  const editReply = useServerFn(editMyReply);

  const loadTickets = async () => {
    try {
      setTickets(await fetchTickets());
    } catch {
      toast.error("Could not load support tickets.");
    } finally {
      setLoading(false);
    }
  };

  const loadAdmins = async () => {
    try {
      setAdmins(await fetchAdmins());
    } catch {
      // Non-blocking
    }
  };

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

  useEffect(() => {
    void loadTickets();
    void loadAdmins();
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) setMyUserId(user.id);
      } catch {
        // Non-blocking
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedTicketId) void loadReplies(selectedTicketId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTicketId]);

  const handleSendReply = async () => {
    if (!selectedTicketId || isHtmlEmpty(replyBody)) return;
    setSending(true);
    try {
      await postReply({
        data: { ticketId: selectedTicketId, body: replyBody.trim() },
      });
      setReplyBody("");
      await loadReplies(selectedTicketId);
      await loadTickets();
      toast.success("Reply sent.");
    } catch {
      toast.error("Could not send reply.");
    } finally {
      setSending(false);
    }
  };

  const handleResolve = async () => {
    if (!selectedTicketId) return;
    setSending(true);
    try {
      await postReply({
        data: {
          ticketId: selectedTicketId,
          body: isHtmlEmpty(replyBody) ? "Marked as resolved." : replyBody,
          newStatus: "resolved",
        },
      });
      setReplyBody("");
      await loadReplies(selectedTicketId);
      await loadTickets();
      toast.success("Ticket resolved.");
    } catch {
      toast.error("Could not resolve ticket.");
    } finally {
      setSending(false);
    }
  };

  const handleAssign = async (ticketId: string, adminId: string) => {
    try {
      await postAssign({
        data: { ticketId, adminId: adminId === "unassigned" ? null : adminId },
      });
      await loadTickets();
      toast.success("Ticket assigned.");
    } catch {
      toast.error("Could not assign ticket.");
    }
  };

  const handleDelete = async (ticketId: string) => {
    if (!window.confirm("Delete this ticket and all its replies?")) return;
    try {
      await postDelete({ data: { ticketId } });
      if (selectedTicketId === ticketId) {
        setSelectedTicketId(null);
        setReplies([]);
      }
      await loadTickets();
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
      if (selectedTicketId) await loadReplies(selectedTicketId);
      toast.success("Reply updated.");
    } catch {
      toast.error("Could not edit reply.");
    } finally {
      setEditSaving(false);
    }
  };

  const filteredTickets = tickets.filter((t) => {
    if (filter !== "all" && t.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.subject.toLowerCase().includes(q) ||
        t.authorName.toLowerCase().includes(q) ||
        t.authorEmail.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId);

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-heading text-lg">
          <MessageSquare className="h-5 w-5 text-primary" />
          Support Portal
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="tickets">
          <TabsList className="mb-4">
            <TabsTrigger value="tickets" className="gap-1.5">
              <Inbox className="h-4 w-4" />
              Tickets
              {tickets.filter((t) => t.status === "new").length > 0 && (
                <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                  {tickets.filter((t) => t.status === "new").length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="chat" className="gap-1.5">
              <MessageSquare className="h-4 w-4" />
              Admin Chat
            </TabsTrigger>
          </TabsList>

          {/* TICKETS TAB */}
          <TabsContent value="tickets">
            <div className="grid gap-4 lg:grid-cols-[320px_1fr] max-lg:grid-cols-1">
              {/* Ticket list */}
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Select
                    value={filter}
                    onValueChange={(v) =>
                      setFilter(v as "all" | SupportTicketStatus)
                    }
                  >
                    <SelectTrigger className="h-8 w-full text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All tickets</SelectItem>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="assigned">Assigned</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                    </SelectContent>
                  </Select>
                  <input
                    type="text"
                    placeholder="Search…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-8 flex-1 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                {loading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredTickets.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No tickets.
                  </p>
                ) : (
                  <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1 lg:max-h-[500px]">
                    {filteredTickets.map((t) => {
                      const style = STATUS_STYLES[t.status];
                      const isSelected = t.id === selectedTicketId;
                      return (
                        <button
                          key={t.id}
                          onClick={() => setSelectedTicketId(t.id)}
                          className={`w-full rounded-lg border p-3 text-left transition-colors ${
                            isSelected
                              ? "border-primary bg-primary/5"
                              : "border-border hover:bg-muted/50"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${style.className}`}
                              >
                                {style.label}
                              </span>
                              {t.assignedToName && (
                                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                  {t.assignedToName}
                                </span>
                              )}
                              {t.participantAdminNames?.map((name) => (
                                <span
                                  key={name}
                                  className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground"
                                >
                                  {name}
                                </span>
                              ))}
                              {t.userAcknowledged && (
                                <span
                                  title="Member confirmed resolved"
                                  className="flex items-center gap-0.5 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-700"
                                >
                                  <ThumbsUp className="h-3 w-3" />
                                  Acknowledged
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {new Date(t.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="truncate text-sm font-medium">
                            {cleanSubject(t.subject)}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {t.authorName} · {t.authorEmail}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                            {t.replyCount > 0 && (
                              <span>
                                {t.replyCount} repl
                                {t.replyCount !== 1 ? "ies" : "y"}
                              </span>
                            )}
                            {(t.userReplyCount ?? 0) > 0 && (
                              <span className="text-primary">
                                · {t.userReplyCount} member follow-up
                                {(t.userReplyCount ?? 0) !== 1 ? "s" : ""}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Ticket detail + reply */}
              <div className="rounded-lg border border-border max-lg:min-h-[300px]">
                {!selectedTicket ? (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-muted-foreground lg:min-h-[400px]">
                    <Inbox className="mb-3 h-10 w-10" />
                    <p className="text-sm">
                      Select a ticket to view the conversation.
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full flex-col">
                    {/* Header */}
                    <div className="border-b border-border p-4">
                      <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                        <div>
                          <h3 className="font-heading text-base font-semibold">
                            {cleanSubject(selectedTicket.subject)}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            From {selectedTicket.authorName} ·{" "}
                            {selectedTicket.authorEmail}
                            {selectedTicket.phone &&
                              ` · ${selectedTicket.phone}`}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                              STATUS_STYLES[selectedTicket.status].className
                            }`}
                          >
                            {STATUS_STYLES[selectedTicket.status].label}
                          </span>
                          {selectedTicket.assignedToName && (
                            <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                              {selectedTicket.assignedToName}
                            </span>
                          )}
                          {selectedTicket.participantAdminNames?.map((name) => (
                            <span
                              key={name}
                              className="rounded bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground"
                            >
                              {name}
                            </span>
                          ))}
                          {selectedTicket.userAcknowledged && (
                            <span
                              title="Member confirmed resolved"
                              className="flex items-center gap-0.5 rounded bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-700"
                            >
                              <ThumbsUp className="h-3 w-3" />
                              Acknowledged
                            </span>
                          )}
                          <button
                            onClick={() => handleDelete(selectedTicket.id)}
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
                          value={selectedTicket.assignedTo ?? "unassigned"}
                          onValueChange={(v) =>
                            handleAssign(selectedTicket.id, v)
                          }
                        >
                          <SelectTrigger className="h-7 w-48 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unassigned">
                              Unassigned
                            </SelectItem>
                            {admins.map((a) => (
                              <SelectItem key={a.id} value={a.id}>
                                {a.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {selectedTicket.assignedToName && (
                          <span className="text-xs text-muted-foreground">
                            → {selectedTicket.assignedToName}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Original message */}
                    <div className="border-b border-border bg-muted/30 p-4">
                      <p className="whitespace-pre-wrap text-sm">
                        {selectedTicket.message}
                      </p>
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
                                r.authorRole === "admin"
                                  ? "items-end"
                                  : "items-start"
                              }`}
                            >
                              {isEditing ? (
                                /* Inline edit mode: editor replaces the bubble */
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
                                        ? {
                                            backgroundColor: color,
                                            color: "#ffffff",
                                          }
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
                                      disabled={
                                        editSaving || isHtmlEmpty(editDraft)
                                      }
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
                                /* Normal bubble + controls below */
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
                                        ? {
                                            backgroundColor: color,
                                            color: "#ffffff",
                                          }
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
                                  {/* Date/time + edit control below the bubble */}
                                  <div className="mt-0.5 flex items-center gap-2 pl-1">
                                    <p className="text-[10px] opacity-60">
                                      {new Date(r.createdAt).toLocaleString()}
                                      {r.editedAt && (
                                        <span className="ml-1 italic opacity-50">
                                          (edited)
                                        </span>
                                      )}
                                    </p>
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
                        {selectedTicket.status !== "resolved" ? (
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
                )}
              </div>
            </div>
          </TabsContent>

          {/* ADMIN CHAT TAB */}
          <TabsContent value="chat">
            <AdminChatTab
              initialUnreadChat={initialUnreadChat}
              onChatRead={onChatRead}
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
