import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getIsPremium } from "@/lib/premium.functions";
import { useViewAsMember } from "@/hooks/useViewAsMember";

// Returns whether the signed-in member has premium access (either the
// 'premium' role from a paid subscription or the 30-day "watched all videos"
// promotion, or the 'admin' role which always gets full access). Used to
// gate the Sharing Plus Link button and the My Share Stats page.
//
// `loaded` is false until the server check resolves; use it to avoid
// flicker when a premium user loads the page.
//
// "View as member" masking: the server returns the premium-role and
// admin-role status separately. In view-as-member mode the ADMIN role is
// masked (so the owner previews the gated member experience — no Admin
// link, locked buttons), but the PREMIUM role is NOT masked. That means a
// member who genuinely earned the 30-day promotion (or pays) still sees the
// Sharing Plus Link work while an admin previews the member layout. An
// admin who has NOT earned premium sees the locked upsell button — the
// true non-paying-member experience.
export const useIsPremium = () => {
  const [premiumRole, setPremiumRole] = useState(false);
  const [adminRole, setAdminRole] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { viewAsMember } = useViewAsMember();
  const checkPremium = useServerFn(getIsPremium);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await checkPremium();
        if (active) {
          setPremiumRole(result.premium);
          setAdminRole(result.admin);
        }
      } catch {
        // On error, default to non-premium (feature stays gated).
        if (active) {
          setPremiumRole(false);
          setAdminRole(false);
        }
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [checkPremium]);

  return {
    isPremium: premiumRole || (adminRole && !viewAsMember),
    loaded,
  };
};
