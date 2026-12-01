// "Welcome back" dropdown banner shown once per browser session on the home
// page. It drops down from beneath the header bar, displays the signed-in
// member's first name + unwatched video count + unread announcement count,
// and auto-dismisses after ~4 seconds.
//
// Data sources:
//  - first name  → profiles table (supabase browser client)
//  - unwatched   → total distinct library ids (getAllDistinctVideoIds) minus
//                  the member's watched set (useWatchedVideos)
//  - unread       → announcements query (useAnnouncements), React-Query cached

import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useWatchedVideos } from "@/hooks/useWatchedVideos";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import { getAllDistinctVideoIds } from "@/components/videoCategories";

const SHOWN_KEY = "tss-welcomeback-shown";

export function WelcomeBackBanner() {
  const [shown, setShown] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [nameLoaded, setNameLoaded] = useState(false);

  const { watched, loaded: watchedLoaded } = useWatchedVideos();
  const { unreadCount, isLoading: announcementsLoading } = useAnnouncements();

  const allIds = getAllDistinctVideoIds();
  // Count library videos NOT in the member's watched set — not total minus
  // watched.size, which can wrongly read 0 when the member has watched extras
  // (e.g. a video later removed from the library) but is missing some.
  const unwatchedCount = allIds.filter((id) => !watched.has(id)).length;

  // Fetch the signed-in member's first name once on mount.
  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        setNameLoaded(true);
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("first_name")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      setFirstName(data?.first_name ?? "");
      setNameLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Show once per browser session, only after all data is loaded.
  useEffect(() => {
    if (!nameLoaded || !watchedLoaded || announcementsLoading) return;
    if (typeof window === "undefined") return;
    try {
      if (window.sessionStorage.getItem(SHOWN_KEY)) return;
      window.sessionStorage.setItem(SHOWN_KEY, "1");
    } catch {
      return;
    }
    setShown(true);

    const hideTimer = window.setTimeout(() => setHiding(true), 9500);
    const removeTimer = window.setTimeout(() => setShown(false), 10000);
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(removeTimer);
    };
  }, [nameLoaded, watchedLoaded, announcementsLoading]);

  // Trigger the enter animation on the next frame after mount so the
  // slide-down transition actually plays.
  useEffect(() => {
    if (!shown) {
      setAnimateIn(false);
      return;
    }
    const raf = requestAnimationFrame(() => setAnimateIn(true));
    return () => cancelAnimationFrame(raf);
  }, [shown]);

  if (!shown) return null;

  return (
    <div
      className={`fixed left-0 right-0 top-16 z-40 bg-primary text-primary-foreground transition-all duration-300 ${
        animateIn && !hiding
          ? "translate-y-0 opacity-100"
          : "-translate-y-full opacity-0"
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 py-2.5">
        <p className="text-center text-sm font-medium leading-relaxed sm:text-base">
          Welcome back{firstName ? `, ${firstName}` : ""}. You have{" "}
          <span className="font-bold">{unwatchedCount}</span> unwatched video
          {unwatchedCount !== 1 ? "s" : ""}. You have{" "}
          <span className="font-bold">{unreadCount}</span> unread message
          {unreadCount !== 1 ? "s" : ""}.
        </p>
      </div>
    </div>
  );
}
