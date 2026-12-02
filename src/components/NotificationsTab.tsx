// Notifications tab — renders the announcement/notification feed inside the
// combined Messages screen. Reuses the announcements hook (read/unread/dismiss)
// and the existing announcement modal for reading the full rich-text body.

import { useState } from "react";
import { Bell, Loader2, X } from "lucide-react";
import { useAnnouncements, type Announcement } from "@/hooks/useAnnouncements";
import { RichTextContent } from "@/components/RichTextEditor";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export function NotificationsTab() {
  const { announcements, readIds, unreadCount, isLoading, markRead, dismiss } =
    useAnnouncements();
  const [active, setActive] = useState<Announcement | null>(null);

  const handleOpen = (a: Announcement) => {
    setActive(a);
    if (!readIds.has(a.id)) {
      markRead(a);
    }
  };

  const handleDismiss = (e: React.MouseEvent, a: Announcement) => {
    e.stopPropagation();
    dismiss(a);
  };

  return (
    <div className="rounded-lg border border-border">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-heading text-base font-semibold">
              Notifications
            </h3>
            <p className="text-xs text-muted-foreground">
              Announcements and updates from the team.
            </p>
          </div>
        </div>
        {unreadCount > 0 && (
          <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">
            {unreadCount} new
          </span>
        )}
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto p-4">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : announcements.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
            <Bell className="mb-3 h-10 w-10" />
            <p className="text-sm">No notifications yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {announcements.map((a) => {
              const isUnread = !readIds.has(a.id);
              return (
                <div
                  key={a.id}
                  className={`group flex items-center gap-1 rounded-lg border p-3 transition-colors ${
                    isUnread
                      ? "border-primary/40 bg-primary/5"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpen(a)}
                    className="flex flex-1 flex-col gap-1 text-left"
                  >
                    <span className="flex items-center gap-2">
                      {isUnread && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                      <span
                        className={
                          isUnread
                            ? "text-sm font-semibold text-foreground"
                            : "text-sm font-medium text-muted-foreground"
                        }
                      >
                        {a.title}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(a.created_at)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDismiss(e, a)}
                    aria-label={`Dismiss ${a.title}`}
                    className="shrink-0 rounded-md p-1 text-muted-foreground/40 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Read modal */}
      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl">{active?.title ?? ""}</DialogTitle>
            <DialogDescription>
              {active ? formatDate(active.created_at) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto">
            <RichTextContent html={active?.body ?? ""} />
          </div>
          <div className="flex justify-end pt-2">
            <Button type="button" onClick={() => setActive(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
