// Admin Chat tab for the Support Portal. Renders the message list with
// per-admin colored bubbles, an inline color picker for the current admin,
// and inline editing/deletion of the admin's own messages.
//
// On desktop the layout is split: a left sidebar lists "All admins" (the
// shared group chat) plus each admin for private 1-on-1 DMs, with unread
// badges per conversation — similar to the ticket list. On mobile a compact
// dropdown selector replaces the sidebar.
//
// On first open, if the admin hasn't chosen a chat color yet, a modal Dialog
// prompts them to pick one before they can start chatting. They can change it
// later at any time via the header popover — no re-prompting.

import { useState, useRef, useEffect } from "react";
import {
  MessageSquare,
  Send,
  Loader2,
  Palette,
  Trash2,
  Pencil,
  X,
  Check,
  Users,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  adminGetChatMessages,
  adminSendChatMessage,
  adminMarkChatRead,
  adminGetMyChatColor,
  adminSetMyChatColor,
  adminEditChatMessage,
  adminDeleteChatMessage,
  adminGetDmThreads,
  adminGetAdminList,
} from "@/lib/support.functions";
import type {
  AdminChatMessageRow,
  AdminDmThreadRow,
} from "@/lib/support.functions";
import { supabase } from "@/integrations/supabase/client";
import { CHAT_COLOR_PALETTE } from "@/lib/support-shared";
import { Button } from "@/components/ui/button";
import { RichTextEditor } from "@/components/RichTextEditor";
import { MessageBody } from "@/components/MessageBody";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const isHtmlEmpty = (html: string) => {
  // An image, video, or other media counts as content even with no text.
  if (/<(?:img|iframe|video|audio|source)[\s>]/i.test(html)) return false;
  return html.replace(/<[^>]*>/g, "").trim().length === 0;
};

// Only real colors for the forced first-time prompt (no "Default"/empty).
const FORCED_COLORS = CHAT_COLOR_PALETTE.filter((c) => c.value !== "");

const ALL_ADMINS = "__all__";

export function AdminChatTab({
  initialUnreadChat = 0,
  onChatRead,
}: {
  initialUnreadChat?: number;
  onChatRead?: () => void;
}) {
  // recipientId: null = shared "All admins" room; a uuid = 1-on-1 DM.
  const [recipientId, setRecipientId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<AdminChatMessageRow[]>([]);
  const [chatBody, setChatBody] = useState("");
  const [loadingChat, setLoadingChat] = useState(true);
  const [sendingChat, setSendingChat] = useState(false);
  const [unreadChat, setUnreadChat] = useState(initialUnreadChat);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [myChatColor, setMyChatColor] = useState<string | null>(null);
  const [colorOpen, setColorOpen] = useState(false);
  const [colorPromptOpen, setColorPromptOpen] = useState(false);
  const [savingColor, setSavingColor] = useState(false);
  const [colorLoaded, setColorLoaded] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [threads, setThreads] = useState<AdminDmThreadRow[]>([]);
  const [sharedRoomUnread, setSharedRoomUnread] = useState(0);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [adminList, setAdminList] = useState<
    { id: string; name: string; chatColor: string | null }[]
  >([]);
  const messagesScrollRef = useRef<HTMLDivElement>(null);

  const fetchChat = useServerFn(adminGetChatMessages);
  const postChat = useServerFn(adminSendChatMessage);
  const markRead = useServerFn(adminMarkChatRead);
  const getColor = useServerFn(adminGetMyChatColor);
  const saveColor = useServerFn(adminSetMyChatColor);
  const editChat = useServerFn(adminEditChatMessage);
  const deleteChat = useServerFn(adminDeleteChatMessage);
  const fetchThreads = useServerFn(adminGetDmThreads);
  const fetchAdminList = useServerFn(adminGetAdminList);

  const loadChat = async (rid: string | null) => {
    setLoadingChat(true);
    try {
      setChatMessages(await fetchChat({ data: { recipientId: rid } }));
      await markRead({ data: { recipientId: rid } });
      setUnreadChat(0);
      onChatRead?.();
      // Refresh sidebar unread badges after marking the thread as read.
      void loadThreads();
    } catch {
      // Non-blocking
    } finally {
      setLoadingChat(false);
    }
  };

  const loadThreads = async () => {
    setLoadingThreads(true);
    try {
      const result = await fetchThreads();
      setThreads(result.threads);
      setSharedRoomUnread(result.sharedRoomUnread);
    } catch {
      // Non-blocking
    } finally {
      setLoadingThreads(false);
    }
  };

  const loadAdminList = async () => {
    try {
      const list = await fetchAdminList();
      setAdminList(list);
    } catch {
      // Non-blocking
    }
  };

  useEffect(() => {
    void loadChat(null);
    void loadThreads();
    void loadAdminList();
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) setMyUserId(user.id);
        const color = await getColor();
        setMyChatColor(color);
        setColorLoaded(true);
        // First-time: no color chosen yet → force the prompt.
        if (!color) setColorPromptOpen(true);
      } catch {
        setColorLoaded(true);
        // Non-blocking
      }
    })();
    // Poll for new DM threads + refresh so unread badges stay current.
    const interval = setInterval(() => {
      void loadThreads();
    }, 15_000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reload the thread when the selected recipient changes.
  useEffect(() => {
    void loadChat(recipientId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipientId]);

  useEffect(() => {
    // Scroll only the messages panel to the bottom — never the whole page.
    const el = messagesScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatMessages]);

  const handleSendChat = async () => {
    if (isHtmlEmpty(chatBody)) return;
    // Guard: require a color before the first chat.
    if (!myChatColor) {
      setColorPromptOpen(true);
      return;
    }
    setSendingChat(true);
    try {
      await postChat({ data: { body: chatBody.trim(), recipientId } });
      setChatBody("");
      await loadChat(recipientId);
      void loadThreads();
    } catch {
      toast.error("Could not send message.");
    } finally {
      setSendingChat(false);
    }
  };

  const handlePickColor = async (value: string) => {
    const next = value || null;
    setSavingColor(true);
    try {
      await saveColor({ data: { color: next } });
      setMyChatColor(next);
      setColorOpen(false);
      setColorPromptOpen(false);
      toast.success("Chat color updated.");
    } catch {
      toast.error("Could not save color.");
    } finally {
      setSavingColor(false);
    }
  };

  const startEdit = (m: AdminChatMessageRow) => {
    setEditingId(m.id);
    setEditDraft(m.body);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft("");
  };

  const saveEdit = async (messageId: string) => {
    if (isHtmlEmpty(editDraft)) return;
    setEditSaving(true);
    try {
      await editChat({ data: { messageId, body: editDraft.trim() } });
      setEditingId(null);
      setEditDraft("");
      await loadChat(recipientId);
      toast.success("Message updated.");
    } catch {
      toast.error("Could not edit message.");
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteChat = async (messageId: string) => {
    setDeletingId(messageId);
    try {
      await deleteChat({ data: { messageId } });
      await loadChat(recipientId);
      void loadThreads();
      toast.success("Message deleted.");
    } catch {
      toast.error("Could not delete message.");
    } finally {
      setDeletingId(null);
    }
  };

  const threadLabel =
    recipientId === null
      ? "All admins"
      : (threads.find((t) => t.recipientId === recipientId)?.recipientName ??
        adminList.find((a) => a.id === recipientId)?.name ??
        "Direct message");

  const selectRecipient = (rid: string | null) => setRecipientId(rid);

  const otherAdmins = adminList.filter((a) => a.id !== myUserId);

  return (
    <div className="flex h-[140vh] flex-col overflow-hidden rounded-lg border border-border sm:h-[calc(100vh-220px)] sm:min-h-[600px]">
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar — conversation list (desktop only) */}
        <div className="hidden w-56 shrink-0 flex-col overflow-y-auto border-r border-border lg:flex">
          <div className="border-b border-border px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Conversations
          </div>
          <button
            type="button"
            onClick={() => selectRecipient(null)}
            className={`flex items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
              recipientId === null
                ? "bg-primary/10 font-medium text-primary"
                : "text-foreground hover:bg-muted"
            }`}
          >
            <Users className="h-4 w-4 shrink-0 opacity-70" />
            <span className="flex-1 truncate">All admins</span>
            {sharedRoomUnread > 0 && (
              <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground">
                {sharedRoomUnread}
              </span>
            )}
          </button>
          {otherAdmins.map((a) => {
            const thread = threads.find((t) => t.recipientId === a.id);
            const active = recipientId === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => selectRecipient(a.id)}
                className={`flex items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                  active
                    ? "bg-primary/10 font-medium text-primary"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-border"
                  style={{ backgroundColor: a.chatColor ?? "transparent" }}
                />
                <span className="flex-1 truncate">{a.name}</span>
                {thread && thread.unreadCount > 0 && (
                  <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground">
                    {thread.unreadCount}
                  </span>
                )}
              </button>
            );
          })}
          {loadingThreads && otherAdmins.length === 0 && (
            <div className="flex justify-center px-3 py-4">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>

        {/* Conversation pane */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Header: mobile selector + thread label + color picker */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
            <div className="flex items-center gap-2">
              {/* Mobile dropdown — replaced by sidebar on desktop */}
              <div className="lg:hidden">
                <Select
                  value={recipientId ?? ALL_ADMINS}
                  onValueChange={(v) =>
                    selectRecipient(v === ALL_ADMINS ? null : v)
                  }
                >
                  <SelectTrigger className="h-8 w-44 gap-1.5 text-xs">
                    <Users className="h-3.5 w-3.5 text-muted-foreground" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_ADMINS}>All admins</SelectItem>
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Direct message
                    </div>
                    {otherAdmins.map((a) => {
                      const thread = threads.find(
                        (t) => t.recipientId === a.id,
                      );
                      return (
                        <SelectItem key={a.id} value={a.id}>
                          <span className="flex items-center gap-2">
                            {a.name}
                            {thread && thread.unreadCount > 0 && (
                              <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold leading-none text-primary-foreground">
                                {thread.unreadCount}
                              </span>
                            )}
                          </span>
                        </SelectItem>
                      );
                    })}
                    {loadingThreads && otherAdmins.length === 0 && (
                      <SelectItem value="__loading" disabled>
                        Loading…
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {threadLabel}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {unreadChat > 0 && (
                <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground lg:hidden">
                  {unreadChat}
                </span>
              )}
              <Popover open={colorOpen} onOpenChange={setColorOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    title="Choose your chat color"
                    className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Palette className="h-3.5 w-3.5" />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-border"
                      style={{ backgroundColor: myChatColor ?? "transparent" }}
                    />
                    My color
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-3" align="end">
                  <p className="mb-2 text-xs font-semibold">
                    Choose your chat bubble color
                  </p>
                  <div className="grid grid-cols-7 gap-1.5">
                    {CHAT_COLOR_PALETTE.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        title={c.label}
                        disabled={savingColor}
                        onClick={() => handlePickColor(c.value)}
                        className={`h-7 w-7 rounded-full border transition-transform hover:scale-110 ${
                          myChatColor === (c.value || null)
                            ? "border-primary ring-2 ring-primary"
                            : "border-border"
                        }`}
                        style={{
                          backgroundColor: c.value || "transparent",
                          backgroundImage: c.value
                            ? undefined
                            : "linear-gradient(135deg,#e2e8f0 25%,#f1f5f9 25%,#f1f5f9 50%,#e2e8f0 50%,#e2e8f0 75%,#f1f5f9 75%)",
                          backgroundSize: c.value ? undefined : "8px 8px",
                        }}
                      />
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Forced first-time color selection dialog */}
          <Dialog
            open={colorPromptOpen}
            onOpenChange={(open) => {
              // Only allow closing once a color has been chosen.
              if (!open && !myChatColor) return;
              setColorPromptOpen(open);
            }}
          >
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Palette className="h-5 w-5 text-primary" />
                  Choose your chat color
                </DialogTitle>
                <DialogDescription>
                  Pick a color for your chat bubbles before you start chatting.
                  You can change it later anytime from the{" "}
                  <span className="font-medium text-foreground">My color</span>{" "}
                  button.
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-6 gap-2 py-2">
                {FORCED_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    title={c.label}
                    disabled={savingColor}
                    onClick={() => handlePickColor(c.value)}
                    className={`h-9 w-9 rounded-full border-2 transition-transform hover:scale-110 ${
                      myChatColor === c.value
                        ? "border-primary ring-2 ring-primary ring-offset-2"
                        : "border-border"
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </DialogContent>
          </Dialog>

          {/* Messages — all bubbles left-aligned (color identifies the sender) */}
          <div
            ref={messagesScrollRef}
            className="flex-1 space-y-3 overflow-y-auto p-4"
          >
            {loadingChat ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : chatMessages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
                <MessageSquare className="mb-3 h-10 w-10" />
                <p className="text-sm">
                  {recipientId === null
                    ? "No messages yet. Start the conversation."
                    : "No messages yet in this direct message."}
                </p>
              </div>
            ) : (
              chatMessages.map((m) => {
                const isMine = m.authorId === myUserId;
                const color = m.authorColor;
                const isEditing = editingId === m.id;
                return (
                  <div key={m.id} className="flex flex-col items-start">
                    {isEditing ? (
                      /* Inline edit mode: editor replaces the bubble */
                      <div className="max-w-[80%] w-full">
                        <div
                          className={`rounded-lg p-2 ${
                            color
                              ? ""
                              : isMine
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
                            {m.authorName}
                          </p>
                          <RichTextEditor
                            value={editDraft}
                            onChange={setEditDraft}
                            compact
                            placeholder="Edit your message…"
                          />
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={editSaving}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-black/10"
                            title="Cancel"
                          >
                            <X className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(m.id)}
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
                      /* Normal bubble */
                      <>
                        <div
                          className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                            color
                              ? ""
                              : isMine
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
                            {m.authorName}
                          </p>
                          <MessageBody body={m.body} allowHtml />
                        </div>
                        {/* Date/time + edit/delete controls below the bubble */}
                        <div className="mt-0.5 flex items-center gap-2 pl-1">
                          <p className="text-[10px] opacity-60">
                            {new Date(m.createdAt).toLocaleString()}
                            {m.editedAt && (
                              <span className="ml-1 italic opacity-50">
                                (edited)
                              </span>
                            )}
                          </p>
                          {isMine && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEdit(m)}
                                className="text-[10px] opacity-50 transition-opacity hover:opacity-100"
                                title="Edit message"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteChat(m.id)}
                                disabled={deletingId === m.id}
                                className="text-[10px] opacity-50 transition-opacity hover:opacity-100 hover:text-destructive disabled:opacity-30"
                                title="Delete message"
                              >
                                {deletingId === m.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Composer */}
          <div className="border-t border-border p-3">
            <div className="mb-2">
              <RichTextEditor
                value={chatBody}
                onChange={setChatBody}
                placeholder={
                  recipientId === null
                    ? "Message all admins…"
                    : `Message ${threadLabel}…`
                }
                compact
              />
            </div>
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={handleSendChat}
                disabled={sendingChat || isHtmlEmpty(chatBody)}
                className="gap-1.5"
              >
                {sendingChat ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
