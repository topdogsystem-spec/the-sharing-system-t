// Client hook for the announcements notification system. Loads
// announcements + the user's read ids, derives unread state, and exposes
// mark-as-read and dismiss. Runs only for authenticated users.

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import {
  getAnnouncements,
  markAnnouncementRead,
  dismissAnnouncement,
} from "@/lib/announcements.functions";
import type { AnnouncementsResult } from "@/lib/announcements.functions";
import { supabase } from "@/integrations/supabase/client";
import { useImpersonation } from "@/hooks/useImpersonation";
import { useState } from "react";

export type Announcement = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  is_draft: boolean;
};

const QUERY_KEY = ["announcements"];

// Session key persists "shown" announcement ids in localStorage so the
// auto-popup only fires once per announcement per browser, even across
// reloads — not just on every session.
const SHOWN_KEY = "tss-announcements-shown";

function readShownIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(SHOWN_KEY);
    return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeShownIds(ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SHOWN_KEY, JSON.stringify([...ids]));
  } catch {
    // ignore
  }
}

export function useAnnouncements() {
  const queryClient = useQueryClient();
  const fetchAnnouncements = useServerFn(getAnnouncements);
  const markReadFn = useServerFn(markAnnouncementRead);
  const dismissFn = useServerFn(dismissAnnouncement);
  // When a super admin is impersonating a member, never mutate the member's
  // read/dismissed state — viewing their notifications must not clear the
  // numbered badges the real member sees.
  const { active: isImpersonating } = useImpersonation();

  const { data, isLoading } = useQuery<AnnouncementsResult>({
    queryKey: QUERY_KEY,
    queryFn: () => fetchAnnouncements(),
    // Only fetch when there is a session.
    enabled: !!supabase,
  });

  const announcements: Announcement[] = (data?.announcements ??
    []) as Announcement[];
  const readIds = new Set<string>(data?.readIds ?? []);

  const unread = announcements.filter((a) => !readIds.has(a.id));
  const unreadCount = unread.length;

  // Auto-popup state: the latest unread announcement the user hasn't seen yet.
  const [autoPopup, setAutoPopup] = useState<Announcement | null>(null);
  const [shownIds, setShownIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === "undefined") return;
    setShownIds(readShownIds());
  }, []);

  useEffect(() => {
    if (!announcements.length || shownIds.size === 0) return;
    // Pick the newest unread announcement the user hasn't been auto-shown.
    const next =
      [...announcements]
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )
        .find((a) => !readIds.has(a.id) && !shownIds.has(a.id)) ?? null;
    setAutoPopup(next);
  }, [announcements, readIds, shownIds]);

  const markMutation = useMutation({
    mutationFn: (announcementId: string) =>
      markReadFn({ data: { announcementId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
  });

  // Mark an announcement read + dismiss the auto-popup + record shown id.
  // Skipped during impersonation so the member's unread badge is preserved.
  const markRead = (announcement: Announcement) => {
    if (!readIds.has(announcement.id) && !isImpersonating) {
      void markMutation.mutate(announcement.id);
    }
    const next = new Set(shownIds);
    next.add(announcement.id);
    setShownIds(next);
    writeShownIds(next);
    setAutoPopup(null);
  };

  const dismissMutation = useMutation({
    mutationFn: (announcementId: string) =>
      dismissFn({ data: { announcementId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
  });

  // Dismiss (hide) an announcement from the member's notification center.
  // Skipped during impersonation so the member's notifications are preserved.
  const dismiss = (announcement: Announcement) => {
    if (!isImpersonating) {
      void dismissMutation.mutate(announcement.id);
    }
  };

  const dismissAutoPopup = (announcement: Announcement) => {
    const next = new Set(shownIds);
    next.add(announcement.id);
    setShownIds(next);
    writeShownIds(next);
    setAutoPopup(null);
  };

  return {
    announcements,
    readIds,
    unreadCount,
    isLoading,
    autoPopup,
    markRead,
    dismiss,
    dismissAutoPopup,
    refetch: () => void queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  };
}
