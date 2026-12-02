// Announcements notification UI — bell icon with unread badge in the header.
// Now links to the combined Messages screen (Messages + Notifications tabs)
// rather than opening its own dropdown, since both kinds of communication
// live there. The auto-popup still surfaces the latest unread announcement
// on visit/login.

import { useState } from "react";
import { Bell } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { useAnnouncements, type Announcement } from "@/hooks/useAnnouncements";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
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
  const { unreadCount: unreadNotifications } = useAnnouncements();
  const unreadMessages = useUnreadMessages();
  const total = unreadNotifications + unreadMessages;

  return (
    <Link
      to="/messages"
      aria-label={`Messages and notifications${total > 0 ? `, ${total} unread` : ""}`}
      className="relative flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
    >
      <Bell className="h-4 w-4" />
      <span className="hidden sm:inline">Notifications</span>
      {total > 0 && (
        <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground ring-2 ring-white">
          {total > 9 ? "9+" : total}
        </span>
      )}
    </Link>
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
