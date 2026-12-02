import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  MessageSquare,
  Send,
  ArrowLeft,
  Clock,
  CheckCircle2,
  Loader2,
  Mail,
  ThumbsUp,
  Pencil,
  X,
  Check,
  MessageCircle,
  Bell,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getMyTickets,
  getMyTicketReplies,
  markMyRepliesRead,
  userReplyToTicket,
  userAcknowledgeTicket,
  editMyReply,
} from "@/lib/support.functions";
import type {
  SupportTicketRow,
  SupportReplyRow,
  SupportTicketStatus,
} from "@/lib/support.functions";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";
import { SharingHubNav } from "@/components/SharingHubNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { MessageBody } from "@/components/MessageBody";
import { RichTextEditor } from "@/components/RichTextEditor";
import { TicketCategoryBadge } from "@/components/TicketCategoryBadge";
import { ContactForm } from "@/components/ContactForm";
import { NotificationsTab } from "@/components/NotificationsTab";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STATUS_STYLES: Record<
  SupportTicketStatus,
  { label: string; className: string }
> = {
  new: {
    label: "Awaiting reply",
    className: "bg-amber-100 text-amber-700",
  },
  assigned: {
    label: "Replied",
    className: "bg-blue-100 text-blue-700",
  },
  resolved: {
    label: "Resolved",
    className: "bg-green-100 text-green-700",
  },
};

export function MessagesInbox() {
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replies, setReplies] = useState<SupportReplyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [acknowledging, setAcknowledging] = useState(false);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const { unreadCount: unreadNotifications } = useAnnouncements();

  const fetchTickets = useServerFn(getMyTickets);
  const fetchReplies = useServerFn(getMyTicketReplies);
  const markRead = useServerFn(markMyRepliesRead);
  const postReply = useServerFn(userReplyToTicket);
  const acknowledge = useServerFn(userAcknowledgeTicket);
  const editReply = useServerFn(editMyReply);

  const loadTickets = async () => {
    try {
      const data = await fetchTickets();
      setTickets(data);
      setUnreadCount(
        data.reduce((sum, t) => sum + (t.unreadReplyCount ?? 0), 0),
      );
    } catch {
      // Non-blocking
    } finally {
      setLoading(false);
    }
  };

  const loadReplies = async (ticketId: string) => {
    setLoadingReplies(true);
    try {
      const data = await fetchReplies({ data: { ticketId } });
      setReplies(data);
      await markRead({ data: { ticketId } });
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId ? { ...t, unreadReplyCount: 0 } : t,
        ),
      );
      setUnreadCount((prev) =>
        Math.max(
          0,
          prev -
            (tickets.find((t) => t.id === ticketId)?.unreadReplyCount ?? 0),
        ),
      );
    } catch {
      // Non-blocking
    } finally {
      setLoadingReplies(false);
    }
  };

  useEffect(() => {
    void loadTickets();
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

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId);

  const handleSendReply = async () => {
    if (!selectedTicketId || !replyBody.trim()) return;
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

  const handleAcknowledge = async () => {
    if (!selectedTicketId) return;
    setAcknowledging(true);
    try {
      await acknowledge({ data: { ticketId: selectedTicketId } });
      await loadTickets();
      toast.success("Thanks for confirming!");
    } catch {
      toast.error("Could not acknowledge ticket.");
    } finally {
      setAcknowledging(false);
    }
  };

  const isHtmlEmpty = (html: string) => {
    // An image, video, or other media counts as content even with no text.
    if (/<(?:img|iframe|video|audio|source)[\s>]/i.test(html)) return false;
    return html.replace(/<[^>]*>/g, "").trim().length === 0;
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

  return (
    <div className="min-h-screen bg-background font-sans">
      <SiteHeader />
      <SharingHubNav />
      <main className="container mx-auto max-w-5xl px-4 pb-12 pt-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Mail className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold">
              My Notifications
            </h1>
            <p className="text-sm text-muted-foreground">
              Your conversations and notifications in one place.
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => setContactOpen(true)}
              className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <MessageCircle className="h-4 w-4" />
              Message Us
            </Button>
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">
                {unreadCount} unread
              </span>
            )}
          </div>
        </div>

        <Tabs defaultValue="messages">
          <TabsList className="mb-4">
            <TabsTrigger value="messages" className="gap-1.5">
              <Mail className="h-4 w-4" />
              Messages
              {unreadCount > 0 && (
                <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                  {unreadCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="notifications" className="gap-1.5">
              <Bell className="h-4 w-4" />
              Notifications
              {unreadNotifications > 0 && (
                <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                  {unreadNotifications}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="messages">
            <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
              {/* Ticket list */}
              <div className="space-y-2">
                {loading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : tickets.length === 0 ? (
                  <Card className="border-border/60">
                    <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                      <MessageSquare className="mb-3 h-10 w-10 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        No messages yet. Use the Contact Us button to ask a
                        question.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1">
                    {tickets.map((t) => {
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
                            <span className="flex items-center gap-1.5">
                              {(t.unreadReplyCount ?? 0) > 0 && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                              )}
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${style.className}`}
                              >
                                {style.label}
                              </span>
                              <TicketCategoryBadge category={t.category} />
                              {t.userAcknowledged && (
                                <span
                                  title="You confirmed this is resolved"
                                  className="flex items-center gap-0.5 text-[10px] font-medium text-green-600"
                                >
                                  <ThumbsUp className="h-3 w-3" />
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {new Date(t.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="truncate text-sm font-medium">
                            {t.subject}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {t.replyCount > 0
                              ? `${t.replyCount} repl${t.replyCount !== 1 ? "ies" : "y"}`
                              : "No replies yet"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Conversation view */}
              <div className="rounded-lg border border-border">
                {!selectedTicket ? (
                  <div className="flex h-full min-h-[400px] flex-col items-center justify-center rounded-lg bg-card text-center text-muted-foreground">
                    <Mail className="mb-3 h-10 w-10" />
                    <p className="text-sm">
                      Select a message to view the conversation.
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full flex-col">
                    {/* Header */}
                    <div className="border-b border-border p-4">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <h3 className="font-heading text-base font-semibold">
                          {selectedTicket.subject}
                        </h3>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                            STATUS_STYLES[selectedTicket.status].className
                          }`}
                        >
                          {STATUS_STYLES[selectedTicket.status].label}
                        </span>
                        <TicketCategoryBadge
                          category={selectedTicket.category}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Submitted{" "}
                        {new Date(selectedTicket.createdAt).toLocaleString()}
                      </p>
                    </div>

                    {/* Original message */}
                    <div className="border-b border-border bg-muted/30 p-4">
                      <p className="mb-1 text-[10px] font-medium text-muted-foreground">
                        You
                      </p>
                      <p className="whitespace-pre-wrap text-sm">
                        {selectedTicket.message}
                      </p>
                    </div>

                    {/* Replies */}
                    <div className="flex-1 space-y-3 overflow-y-auto p-4">
                      {loadingReplies ? (
                        <div className="flex justify-center py-4">
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        </div>
                      ) : replies.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted-foreground">
                          No replies yet. An admin will respond soon.
                        </p>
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
                          return (
                            <div
                              key={r.id}
                              className={`flex flex-col ${
                                r.authorRole === "admin"
                                  ? "items-start"
                                  : "items-end"
                              }`}
                            >
                              {editingReplyId === r.id ? (
                                /* Inline edit mode */
                                <div className="max-w-[80%] w-full">
                                  <div
                                    className={`rounded-lg p-2 ${
                                      r.authorRole === "admin"
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-muted"
                                    }`}
                                  >
                                    <p className="mb-1 text-[10px] font-medium opacity-70">
                                      {r.authorRole === "admin"
                                        ? `Admin · ${r.authorName}`
                                        : "You"}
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
                                /* Normal bubble */
                                <>
                                  <div
                                    className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                                      r.authorRole === "admin"
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-muted"
                                    }`}
                                  >
                                    <p className="mb-1 text-[10px] font-medium opacity-70">
                                      {r.authorRole === "admin"
                                        ? `Admin · ${r.authorName}`
                                        : "You"}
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
                                    {r.authorId === myUserId &&
                                      !r.isResolution && (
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

                    {/* Reply composer or acknowledge / resolved footer */}
                    {selectedTicket.status === "resolved" ? (
                      <div className="border-t border-border p-3">
                        {selectedTicket.userAcknowledged ? (
                          <div className="flex justify-center py-2">
                            <div className="flex max-w-[90%] flex-col items-center rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-center text-sm text-green-700">
                              <CheckCircle2 className="mb-1 h-4 w-4 text-green-600" />
                              <p className="font-medium">
                                You confirmed this is resolved.
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <p className="text-center text-xs text-muted-foreground">
                              An admin marked this as resolved. If you still
                              need help, send a follow-up below.
                            </p>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={handleAcknowledge}
                                disabled={acknowledging}
                                className="gap-1.5"
                              >
                                {acknowledging ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <ThumbsUp className="h-4 w-4" />
                                )}
                                Looks good
                              </Button>
                              <div className="flex flex-1 gap-2">
                                <Textarea
                                  value={replyBody}
                                  onChange={(e) => setReplyBody(e.target.value)}
                                  placeholder="Still need help? Type a follow-up…"
                                  className="min-h-[40px] flex-1 resize-none text-sm"
                                  onKeyDown={(e) => {
                                    if (
                                      e.key === "Enter" &&
                                      (e.metaKey || e.ctrlKey)
                                    ) {
                                      void handleSendReply();
                                    }
                                  }}
                                />
                                <Button
                                  size="sm"
                                  onClick={handleSendReply}
                                  disabled={sending || !replyBody.trim()}
                                  className="shrink-0"
                                >
                                  {sending ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Send className="h-4 w-4" />
                                  )}
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="border-t border-border p-3">
                        <Textarea
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                          placeholder="Type a reply…"
                          className="mb-2 min-h-[60px] resize-none text-sm"
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                              void handleSendReply();
                            }
                          }}
                        />
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            onClick={handleSendReply}
                            disabled={sending || !replyBody.trim()}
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
                    )}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="notifications">
            <NotificationsTab />
          </TabsContent>
        </Tabs>

        <div className="mt-6">
          <Button
            asChild
            size="sm"
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to library
            </Link>
          </Button>
        </div>
      </main>

      <Dialog
        open={contactOpen}
        onOpenChange={(open) => {
          setContactOpen(open);
          if (!open) void loadTickets();
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Contact Us</DialogTitle>
          </DialogHeader>
          <ContactForm />
        </DialogContent>
      </Dialog>
    </div>
  );
}
