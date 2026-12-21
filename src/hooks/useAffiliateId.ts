import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Loads the signed-in member's Life's Abundance rep (affiliate) id from their
// own profile row (RLS allows owners to read their own profile). Used to gate
// Sharing Plus Link creation — a shared page's Buy Now button only credits the
// rep when their affiliate id is set, so we block link creation until it is.
//
// Two things this hook has to get right, both learned from a live report:
//
// 1. It must not conclude "this member has no rep ID" before the stored session
//    has been restored. The library mounts one hook per video card, and the
//    first card to mount ran its lookup before the auth client had the session,
//    got "no user", and cached that as "no rep ID" — so that one card told a
//    member who DOES have a rep ID to go add one, and refused to copy a link.
//    We now wait for the auth client to report the session before deciding.
//
// 2. It must ask the server once, not once per card. The answer is cached for
//    the page load and shared by every mounted hook (same pattern as
//    useIsPremium), so a 14-card category fires a single profile read.

type AffiliateResult = { affiliateId: string | null };

let cachedResult: AffiliateResult | null = null;
let pendingCheck: Promise<AffiliateResult> | null = null;
const listeners = new Set<(result: AffiliateResult) => void>();

// Drop the cached answer when the signed-in identity changes, so one member's
// rep ID can never be shown to the next member in the same tab.
const resetAffiliateCache = () => {
  cachedResult = null;
  pendingCheck = null;
};

// Resolve the signed-in user, waiting briefly for the auth client to restore a
// stored session. Resolves null only when there genuinely is no session.
const resolveUser = async () => {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) return data.session.user;

  return new Promise<{ id: string } | null>((resolve) => {
    let settled = false;
    let unsubscribe: (() => void) | undefined;
    const finish = (user: { id: string } | null) => {
      if (settled) return;
      settled = true;
      unsubscribe?.();
      clearTimeout(timer);
      resolve(user);
    };
    const { data: authData } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) finish(session.user);
      },
    );
    unsubscribe = () => authData.subscription.unsubscribe();
    const timer = setTimeout(() => finish(null), 3000);
  });
};

const readAffiliateId = async (): Promise<AffiliateResult> => {
  const user = await resolveUser();
  if (!user) return { affiliateId: null };

  const { data, error } = await supabase
    .from("profiles")
    .select("affiliate_id")
    .eq("id", user.id)
    .maybeSingle();
  // A failed read is not an answer — throw so the failure is never cached and a
  // later mount can retry instead of permanently claiming there is no rep ID.
  if (error) throw error;

  return {
    affiliateId:
      (data as { affiliate_id?: string | null } | null)?.affiliate_id?.trim() ||
      null,
  };
};

const runCheck = (): Promise<AffiliateResult> => {
  if (cachedResult) return Promise.resolve(cachedResult);
  if (pendingCheck) return pendingCheck;

  pendingCheck = readAffiliateId()
    .then((result) => {
      cachedResult = result;
      listeners.forEach((listener) => listener(result));
      return result;
    })
    .catch((): AffiliateResult => ({ affiliateId: null }))
    .finally(() => {
      pendingCheck = null;
    });

  return pendingCheck;
};

export const useAffiliateId = () => {
  const [result, setResult] = useState<AffiliateResult | null>(cachedResult);
  const [loaded, setLoaded] = useState(cachedResult !== null);

  useEffect(() => {
    // A card that mounts after the check resolved gets the answer instantly.
    if (cachedResult) {
      setResult(cachedResult);
      setLoaded(true);
      return;
    }

    let active = true;
    const listener = (next: AffiliateResult) => {
      if (!active) return;
      setResult(next);
      setLoaded(true);
    };
    listeners.add(listener);

    runCheck().then(listener);

    return () => {
      active = false;
      listeners.delete(listener);
    };
  }, []);

  // Clear the shared cache whenever the signed-in user changes.
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
        resetAffiliateCache();
      }
    });
    unsubscribe = () => data.subscription.unsubscribe();
    return () => unsubscribe?.();
  }, []);

  return { affiliateId: result?.affiliateId ?? null, loaded };
};
