import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getPromotionStatus } from "@/lib/promotion.functions";

// Fetches the signed-in member's promotion status for the My Share Stats
// countdown banner. Returns whether the member is in their free 30-day window
// (or the 3-day grace period after it) and the days remaining, so the stats
// page can show a countdown urging them to upgrade before stats are purged.

export type PromotionBannerState = {
  loading: boolean;
  // True if the member has an active or grace-period promotion grant.
  show: boolean;
  // Days left in the free 30-day window (0 once expired).
  daysLeft: number;
  // True once the 30 days are up but the 3-day grace window is still running.
  graceActive: boolean;
  // Days left in the grace window.
  graceDaysLeft: number;
  // True if the free-period stats were already purged.
  purged: boolean;
};

export const usePromotionBanner = (): PromotionBannerState => {
  const [state, setState] = useState<PromotionBannerState>({
    loading: true,
    show: false,
    daysLeft: 0,
    graceActive: false,
    graceDaysLeft: 0,
    purged: false,
  });
  const fetchStatus = useServerFn(getPromotionStatus);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await fetchStatus();
        if (!active) return;
        const show = s.claimed && !s.purged;
        setState({
          loading: false,
          show,
          daysLeft: s.daysLeft ?? 0,
          graceActive: !!s.graceActive,
          graceDaysLeft: s.graceDaysLeft ?? 0,
          purged: s.purged,
        });
      } catch {
        if (active)
          setState({
            loading: false,
            show: false,
            daysLeft: 0,
            graceActive: false,
            graceDaysLeft: 0,
            purged: false,
          });
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchStatus]);

  return state;
};
