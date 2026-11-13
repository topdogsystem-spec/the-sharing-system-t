// Announcements notification UI — bell icon with unread badge in the header,
// a dropdown listing unread/missed announcement titles, and a modal to read
// the full body. Also handles the auto-popup of the latest unread
// announcement on visit.

import { useState } from "react";
import { Bell, X } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { useAnnouncements, type Announcement } from "@/hooks/useAnnouncements";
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
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/RichTextEditor";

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

export function AnnouncementBell() {
  const { announcements, readIds, unreadCount, markRead, dismiss } =
    useAnnouncements();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Announcement | null>(null);

  const handleOpen = (a: Announcement) => {
    setActive(a);
    setOpen(false);
    if (!readIds.has(a.id)) {
      markRead(a);
    }
  };

  const handleDismiss = (e: React.MouseEvent, a: Announcement) => {
    // Prevent the row's onClick (which opens the modal) from firing.
    e.stopPropagation();
    dismiss(a);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
            className="relative flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground ring-2 ring-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-80 max-w-[calc(100vw-2rem)] p-0"
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Updates</p>
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                {unreadCount} new
              </span>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {announcements.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                No updates yet.
              </p>
            ) : (
              announcements.map((a) => {
                const isUnread = !readIds.has(a.id);
                return (
                  <div
                    key={a.id}
                    className="group flex items-center gap-1 border-b px-4 py-3 last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpen(a)}
                      className="flex flex-1 flex-col gap-1 text-left transition-colors hover:bg-muted/60"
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
                      className="shrink-0 rounded-md p-1 text-muted-foreground/40 opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>

      <AnnouncementModal
        announcement={active}
        onClose={() => setActive(null)}
      />
    </>
  );
}

export function AnnouncementModal({
  announcement,
  onClose,
}: {
  announcement: Announcement | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!announcement} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {announcement?.title ?? ""}
          </DialogTitle>
          <DialogDescription>
            {announcement ? formatDate(announcement.created_at) : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
          <RichTextContent html={announcement?.body ?? ""} />
        </div>
        <div className="flex justify-end pt-2">
          <Button type="button" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Auto-popup that surfaces the latest unread announcement on visit/login.
export function AnnouncementAutoPopup() {
  const { autoPopup, dismissAutoPopup } = useAnnouncements();
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  const current = autoPopup && dismissedId !== autoPopup.id ? autoPopup : null;

  if (!current) return null;

  return (
    <Dialog
      open={!!current}
      onOpenChange={(o) => {
        if (!o) {
          setDismissedId(current.id);
          dismissAutoPopup(current);
        }
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{current.title}</DialogTitle>
          <DialogDescription>
            {formatDate(current.created_at)}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
          <RichTextContent html={current.body} />
        </div>
        <div className="flex justify-end pt-2">
          <Button
            type="button"
            onClick={() => {
              setDismissedId(current.id);
              dismissAutoPopup(current);
            }}
          >
            Got it
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
