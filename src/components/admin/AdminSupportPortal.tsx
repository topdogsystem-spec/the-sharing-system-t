import { useState, useEffect, useRef } from "react";
import {
  MessageSquare,
  Inbox,
  Loader2,
  ThumbsUp,
  ArrowLeft,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  adminGetTickets,
  adminGetAdminList,
  adminMarkMemberRepliesRead,
} from "@/lib/support.functions";
import type {
  SupportTicketRow,
  SupportTicketStatus,
} from "@/lib/support.functions";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminChatTab } from "@/components/admin/AdminChatTab";
import { AdminTicketDetail } from "@/components/admin/AdminTicketDetail";
import { TicketCategoryBadge } from "@/components/TicketCategoryBadge";
import { Button } from "@/components/ui/button";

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

export function AdminSupportPortal({
  initialUnreadChat = 0,
  onChatRead,
  onCountsChanged,
}: {
  initialUnreadChat?: number;
  onChatRead?: () => void;
  /** Called after a ticket's member replies are marked read, so the header
   *  and Support tab badges can drop immediately instead of waiting for the
   *  next poll. */
  onCountsChanged?: () => void;
}) {
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | SupportTicketStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | string>("all");
  const [search, setSearch] = useState("");
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  // On phones the ticket list and the conversation are shown one at a time,
  // so bring the conversation into view when a ticket is opened.
  useEffect(() => {
    if (!selectedTicketId || typeof window === "undefined") return;
    if (window.matchMedia("(max-width: 1023px)").matches) {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedTicketId]);

  const fetchTickets = useServerFn(adminGetTickets);
  const fetchAdmins = useServerFn(adminGetAdminList);
  const markMemberRepliesReadFn = useServerFn(adminMarkMemberRepliesRead);
  const queryClient = useQueryClient();

  const loadTickets = async (silent = false) => {
    try {
      setTickets(await fetchTickets());
    } catch {
      if (!silent) toast.error("Could not load support tickets.");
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

  // Poll quietly so a member reply lifts its ticket to the top of the list
  // without the admin having to reload the page.
  useEffect(() => {
    const id = window.setInterval(() => {
      void loadTickets(true);
    }, 30000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opening a ticket's conversation is what "reads" its member replies, so
  // clear that ticket's blue badge here and refresh the header/Support tab
  // counts right away. The read marker is per-admin and idempotent.
  useEffect(() => {
    if (!selectedTicketId) return;
    const opened = tickets.find((t) => t.id === selectedTicketId);
    if (!opened || (opened.unreadMemberReplyCount ?? 0) === 0) return;
    let active = true;
    (async () => {
      try {
        await markMemberRepliesReadFn({ data: { ticketId: selectedTicketId } });
        if (!active) return;
        await loadTickets(true);
        onCountsChanged?.();
        void queryClient.invalidateQueries({ queryKey: ["admin-counts"] });
      } catch {
        // Non-blocking — the badge simply stays until the next successful open.
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTicketId]);

  const filteredTickets = tickets.filter((t) => {
    if (filter !== "all" && t.status !== filter) return false;
    if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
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
  const newTicketCount = tickets.filter((t) => t.status === "new").length;
  // Member follow-ups this admin has not opened yet — the "a member replied"
  // count on the Tickets tab.
  const unreadMemberReplyCount = tickets.reduce(
    (sum, t) => sum + (t.unreadMemberReplyCount ?? 0),
    0,
  );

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
              {newTicketCount > 0 && (
                <span
                  className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground"
                  title={`${newTicketCount} new ticket${newTicketCount === 1 ? "" : "s"} awaiting a reply`}
                >
                  {newTicketCount}
                </span>
              )}
              {unreadMemberReplyCount > 0 && (
                <span
                  className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground"
                  title={`${unreadMemberReplyCount} new member repl${unreadMemberReplyCount === 1 ? "y" : "ies"} to read`}
                >
                  {unreadMemberReplyCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="chat" className="gap-1.5">
              <MessageSquare className="h-4 w-4" />
              Admin Chat
              {initialUnreadChat > 0 && (
                <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                  {initialUnreadChat}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* TICKETS TAB */}
          <TabsContent value="tickets">
            <div className="grid gap-4 lg:grid-cols-[320px_1fr] max-lg:grid-cols-1">
              {/* Ticket list */}
              <div
                className={`space-y-3 ${selectedTicketId ? "max-lg:hidden" : ""}`}
              >
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Select
                    value={filter}
                    onValueChange={(v) =>
                      setFilter(v as "all" | SupportTicketStatus)
                    }
                  >
                    <SelectTrigger className="h-8 w-full text-xs sm:w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All tickets</SelectItem>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="assigned">Assigned</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={categoryFilter}
                    onValueChange={(v) => setCategoryFilter(v)}
                  >
                    <SelectTrigger className="h-8 w-full text-xs sm:w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All categories</SelectItem>
                      <SelectItem value="tech_support">Tech Support</SelectItem>
                      <SelectItem value="my_account">My Account</SelectItem>
                      <SelectItem value="suggestions">Suggestions</SelectItem>
                      <SelectItem value="general">General</SelectItem>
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
                              {/* Member replied and this admin hasn't opened
                                  it yet. */}
                              {(t.unreadMemberReplyCount ?? 0) > 0 && (
                                <span
                                  className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground"
                                  title={`${t.unreadMemberReplyCount} new member repl${(t.unreadMemberReplyCount ?? 0) === 1 ? "y" : "ies"}`}
                                >
                                  {t.unreadMemberReplyCount}
                                </span>
                              )}
                              <TicketCategoryBadge category={t.category} />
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
                            <span
                              className="shrink-0 text-[10px] text-muted-foreground"
                              title="Last activity on this ticket"
                            >
                              {new Date(t.lastActivityAt).toLocaleDateString()}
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
              <div
                ref={detailRef}
                className={`rounded-lg border border-border max-lg:min-h-[300px] ${
                  selectedTicketId ? "" : "max-lg:hidden"
                }`}
              >
                {/* Phone-only: return to the ticket list */}
                {selectedTicket && (
                  <div className="border-b border-border p-2 lg:hidden">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => setSelectedTicketId(null)}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back to tickets
                    </Button>
                  </div>
                )}
                {!selectedTicket ? (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-muted-foreground lg:min-h-[400px]">
                    <Inbox className="mb-3 h-10 w-10" />
                    <p className="text-sm">
                      Select a ticket to view the conversation.
                    </p>
                  </div>
                ) : (
                  <AdminTicketDetail
                    ticket={selectedTicket}
                    admins={admins}
                    myUserId={myUserId}
                    onTicketsChanged={loadTickets}
                  />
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
