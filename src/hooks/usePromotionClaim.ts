import { useState, useEffect, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { claimPromotion, getPromotionStatus } from "@/lib/promotion.functions";
import { getAllDistinctVideoIds } from "@/components/videoCategories";
import { isPromotionWindowActive } from "@/lib/promotion-config";

// Watches the member's watched-videos set and auto-claims the 30-day Share
// Plus promotion the moment they've watched every distinct video in the
// library (during the active promotional window). Exposes the claim result so
// the UI can show a congratulations dialog.
//
// Also exposes the member's current promotion status (claimed, days left) so
// the home page can show a "X days of Share Plus remaining" indicator.
export const usePromotionClaim = (watched: Set<string>) => {
  const [justClaimed, setJustClaimed] = useState<{
    granted: boolean;
    expiresAt: string | null;
    reason?: string;
  } | null>(null);
  const [status, setStatus] = useState<{
    active: boolean;
    claimed: boolean;
    daysLeft: number | null;
  }>({ active: false, claimed: false, daysLeft: null });
  const [claiming, setClaiming] = useState(false);
  const claim = useServerFn(claimPromotion);
  const fetchStatus = useServerFn(getPromotionStatus);

  // Load the member's current promotion status on mount.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await fetchStatus();
        if (active) {
          setStatus({
            active: s.active,
            claimed: s.claimed,
            daysLeft: s.daysLeft,
          });
        }
      } catch {
        // Ignore — status is best-effort.
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchStatus]);

  // Auto-claim when the member has watched every distinct video during the
  // active window. Only attempts once per session to avoid repeated calls.
  const allIds = getAllDistinctVideoIds();
  const allWatched = allIds.length > 0 && allIds.every((id) => watched.has(id));

  const attemptedRef = useCallback(() => {
    return (window as unknown as { __promotionClaimAttempted?: boolean })
      .__promotionClaimAttempted;
  }, []);

  useEffect(() => {
    if (!isPromotionWindowActive()) return;
    if (!allWatched) return;
    if (status.claimed) return;
    if (claiming) return;
    if (attemptedRef()) return;

    (
      window as unknown as { __promotionClaimAttempted?: boolean }
    ).__promotionClaimAttempted = true;
    setClaiming(true);
    (async () => {
      try {
        const result = await claim();
        setJustClaimed(result);
        if (result.granted) {
          setStatus({
            active: true,
            claimed: true,
            daysLeft: 30,
          });
        }
      } catch {
        // Ignore — claim is best-effort.
      } finally {
        setClaiming(false);
      }
    })();
  }, [allWatched, status.claimed, claiming, claim, attemptedRef]);

  const dismissJustClaimed = useCallback(() => {
    setJustClaimed(null);
  }, []);

  return { justClaimed, dismissJustClaimed, status, claiming };
};
