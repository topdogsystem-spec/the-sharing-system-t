import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getSubscriptionStatus } from "@/lib/premium.functions";

// Fetches the signed-in member's full subscription + promotion status so the
// profile Subscription tab can distinguish:
//   - a live Stripe subscription (show the "Manage subscription" button)
//   - a claimed free 30-day promotion (show the free-period info + upgrade)
//   - neither (show the "no active subscription" message)
//
// `subscriptionStatus` carries the raw Stripe status so the tab can warn a
// member whose card failed ('past_due') while Stripe retries it — they keep
// access, so they must not be shown an upgrade prompt.

export type SubscriptionStatus = {
  loading: boolean;
  hasActiveSubscription: boolean;
  subscriptionStatus: string | null;
  promotion: {
    claimed: boolean;
    daysLeft: number | null;
    totalDays: number;
    graceActive: boolean;
    graceDaysLeft: number | null;
    purged: boolean;
  } | null;
};

export const useSubscriptionStatus = (): SubscriptionStatus => {
  const [state, setState] = useState<SubscriptionStatus>({
    loading: true,
    hasActiveSubscription: false,
    subscriptionStatus: null,
    promotion: null,
  });
  const fetchStatus = useServerFn(getSubscriptionStatus);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await fetchStatus();
        if (!active) return;
        setState({
          loading: false,
          hasActiveSubscription: s.hasActiveSubscription,
          subscriptionStatus: s.subscriptionStatus ?? null,
          promotion: s.promotion,
        });
      } catch {
        if (active)
          setState({
            loading: false,
            hasActiveSubscription: false,
            subscriptionStatus: null,
            promotion: null,
          });
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchStatus]);

  return state;
};
