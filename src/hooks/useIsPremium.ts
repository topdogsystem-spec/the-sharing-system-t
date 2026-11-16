import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getIsPremium } from "@/lib/premium.functions";

// Returns whether the signed-in member has premium access (either the
// 'premium' role from a paid subscription, or the 'admin' role which always
// gets full access). Used to gate the Sharing Plus Link button and the My
// Share Stats page.
//
// `loaded` is false until the server check resolves; use it to avoid
// flicker when a premium user loads the page.
export const useIsPremium = () => {
  const [isPremium, setIsPremium] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const checkPremium = useServerFn(getIsPremium);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await checkPremium();
        if (active) setIsPremium(result);
      } catch {
        // On error, default to non-premium (feature stays gated).
        if (active) setIsPremium(false);
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [checkPremium]);

  return { isPremium, loaded };
};
