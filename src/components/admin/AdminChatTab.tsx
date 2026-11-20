// Admin Chat tab for the Support Portal. Renders the message list with
// per-admin colored bubbles, an inline color picker for the current admin,
// and inline editing of the admin's own messages.
//
// On first open, if the admin hasn't chosen a chat color yet, a modal Dialog
// prompts them to pick one before they can start chatting. They can change it
// later at any time via the header popover — no re-prompting.

import { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, Loader2, Palette } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  adminGetChatMessages,
  adminSendChatMessage,
  adminMarkChatRead,
  adminGetMyChatColor,
  adminSetMyChatColor,
  adminEditChatMessage,
} from "@/lib/support.functions";
import type { AdminChatMessageRow } from "@/lib/support.functions";
import { supabase } from "@/integrations/supabase/client";
import { CHAT_COLOR_PALETTE } from "@/lib/support-shared";
import { Button } from "@/components/ui/button";
import { RichTextEditor } from "@/components/RichTextEditor";
import { EditableMessage } from "@/components/EditableMessage";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const isHtmlEmpty = (html: string) =>
  html.replace(/<[^>]*>/g, "").trim().length === 0;

// Only real colors for the forced first-time prompt (no "Default"/empty).
const FORCED_COLORS = CHAT_COLOR_PALETTE.filter((c) => c.value !== "");

export function AdminChatTab({
  initialUnreadChat = 0,
  onChatRead,
}: {
  initialUnreadChat?: number;
  onChatRead?: () => void;
}) {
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
  const chatEndRef = useRef<HTMLDivElement>(null);

  const fetchChat = useServerFn(adminGetChatMessages);
  const postChat = useServerFn(adminSendChatMessage);
  const markRead = useServerFn(adminMarkChatRead);
  const getColor = useServerFn(adminGetMyChatColor);
  const saveColor = useServerFn(adminSetMyChatColor);
  const editChat = useServerFn(adminEditChatMessage);

  const loadChat = async () => {
    setLoadingChat(true);
    try {
      setChatMessages(await fetchChat());
      await markRead();
      setUnreadChat(0);
      onChatRead?.();
    } catch {
      // Non-blocking
    } finally {
      setLoadingChat(false);
    }
  };

  useEffect(() => {
    void loadChat();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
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
      await postChat({ data: { body: chatBody.trim() } });
      setChatBody("");
      await loadChat();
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

  const handleEditChat = async (messageId: string, newBody: string) => {
    try {
      await editChat({ data: { messageId, body: newBody } });
      await loadChat();
      toast.success("Message updated.");
    } catch {
      toast.error("Could not edit message.");
      throw new Error("edit failed");
    }
  };

  return (
    <div className="flex h-[500px] flex-col rounded-lg border border-border">
      {/* Color picker + unread badge header */}
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">
          Admin Chat
        </span>
        <div className="flex items-center gap-2">
          {unreadChat > 0 && (
            <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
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
              Pick a color for your chat bubbles before you start chatting. You
              can change it later anytime from the{" "}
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
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {loadingChat ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : chatMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
            <MessageSquare className="mb-3 h-10 w-10" />
            <p className="text-sm">No messages yet. Start the conversation.</p>
          </div>
        ) : (
          chatMessages.map((m) => {
            const isMine = m.authorId === myUserId;
            const color = m.authorColor;
            return (
              <div key={m.id} className="flex flex-col items-start">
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
                  <EditableMessage
                    body={m.body}
                    allowHtml
                    color={null}
                    canEdit={isMine}
                    editedAt={m.editedAt}
                    onEdit={(newBody) => handleEditChat(m.id, newBody)}
                  />
                  <p className="mt-1 text-[10px] opacity-60">
                    {new Date(m.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-border p-3">
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <RichTextEditor
              value={chatBody}
              onChange={setChatBody}
              placeholder="Message other admins…"
              compact
            />
          </div>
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
  );
}
