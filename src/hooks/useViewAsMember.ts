import { useState, useEffect, useCallback } from "react";

// Admin "view as member" mode. When an admin flips this on, the
// useIsAdmin / useIsPremium hooks report false everywhere, so the admin
// sees exactly what a non-paying member sees: locked Sharing Plus Link
// button, no Admin link, and the upgrade checkout on the stats page.
//
// The flag lives in localStorage so it survives reloads within the same
// browser, and a custom event keeps every mounted hook in sync when the
// toggle changes. Only real admins can see the toggle (gated by
// useIsAdmin's isRealAdmin), so it can never leak to ordinary members.

const STORAGE_KEY = "tss_view_as_member";
const EVENT = "tss-view-as-member-change";

export const useViewAsMember = () => {
  const [viewAsMember, setViewAsMemberState] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(STORAGE_KEY) === "1";
  });

  useEffect(() => {
    const handler = () => {
      setViewAsMemberState(
        typeof window !== "undefined" &&
          localStorage.getItem(STORAGE_KEY) === "1",
      );
    };
    window.addEventListener(EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const setViewAsMember = useCallback((v: boolean) => {
    if (typeof window === "undefined") return;
    if (v) localStorage.setItem(STORAGE_KEY, "1");
    else localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { viewAsMember, setViewAsMember };
};
