import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getIsPremium } from "@/lib/premium.functions";
import { useViewAsMember } from "@/hooks/useViewAsMember";

// Returns whether the signed-in member has premium access (either the
// 'premium' role from a paid subscription or the 30-day "watched all videos"
// promotion, an active subscription record, or the 'admin' role which always
// gets full access). Used to gate the Sharing Plus Link button and the My
// Share Stats page.
//
// `loaded` is false until the server check resolves; use it to avoid
// flicker when a premium user loads the page.
//
// The answer is cached for the page load and shared by every mounted hook.
// The library renders one hook per video card, and the carousel unmounts and
// remounts cards as you scroll; without a shared cache each card fired its
// own check and a card that remounted mid-flight discarded the answer, so
// some cards showed the locked "Upgrade to Sharing Plus" button to a member
// who actually has premium access. One shared promise fixes that: the first
// hook to mount starts the check, every other hook (including ones that mount
// later) reads the same resolved value immediately.
//
// "View as member" masking: the server returns the premium-role and
// admin-role status separately. In view-as-member mode the ADMIN role is
// masked (so the owner previews the gated member experience — no Admin
// link, locked buttons), but the PREMIUM role is NOT masked. That means a
// member who genuinely earned the 30-day promotion (or pays) still sees the
// Sharing Plus Link work while an admin previews the member layout. An
// admin who has NOT earned premium sees the locked upsell button — the
// true non-paying-member experience.

type PremiumResult = { premium: boolean; admin: boolean };

let cachedResult: PremiumResult | null = null;
let pendingCheck: Promise<PremiumResult> | null = null;
const listeners = new Set<(result: PremiumResult) => void>();

// Drop the cached answer when the signed-in identity changes, so one member's
// premium state can never be shown to the next member in the same tab.
const resetPremiumCache = () => {
  cachedResult = null;
  pendingCheck = null;
};

const runCheck = (
  fetcher: () => Promise<PremiumResult>,
): Promise<PremiumResult> => {
  if (cachedResult) return Promise.resolve(cachedResult);
  if (pendingCheck) return pendingCheck;

  pendingCheck = fetcher()
    .then((result) => {
      cachedResult = result;
      listeners.forEach((listener) => listener(result));
      return result;
    })
    .catch((): PremiumResult => {
      // On error, report non-premium (the feature stays gated) but do not
      // cache the failure — a later mount can retry.
      return { premium: false, admin: false };
    })
    .finally(() => {
      pendingCheck = null;
    });

  return pendingCheck;
};

export const useIsPremium = () => {
  const [result, setResult] = useState<PremiumResult | null>(cachedResult);
  const [loaded, setLoaded] = useState(cachedResult !== null);
  const { viewAsMember } = useViewAsMember();
  const checkPremium = useServerFn(getIsPremium);

  useEffect(() => {
    // A card that mounts after the check resolved gets the answer instantly.
    if (cachedResult) {
      setResult(cachedResult);
      setLoaded(true);
      return;
    }

    let active = true;
    const listener = (next: PremiumResult) => {
      if (!active) return;
      setResult(next);
      setLoaded(true);
    };
    listeners.add(listener);

    runCheck(() => checkPremium()).then(listener);

    return () => {
      active = false;
      listeners.delete(listener);
    };
  }, [checkPremium]);

  // Clear the shared cache whenever the signed-in user changes (sign in, sign
  // out, or a different account in the same tab).
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    import("@/integrations/supabase/client").then(({ supabase }) => {
      const { data } = supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
          resetPremiumCache();
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => unsubscribe?.();
  }, []);

  const premiumRole = result?.premium ?? false;
  const adminRole = result?.admin ?? false;

  return {
    isPremium: premiumRole || (adminRole && !viewAsMember),
    loaded,
  };
};
