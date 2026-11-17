import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Loads the signed-in member's Life's Abundance rep (affiliate) id from their
// own profile row (RLS allows owners to read their own profile). Used to gate
// Sharing Plus Link creation — a shared page's Buy Now button only credits the
// rep when their affiliate id is set, so we block link creation until it is.
export const useAffiliateId = () => {
  const [affiliateId, setAffiliateId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) {
          setLoaded(true);
          return;
        }
        const { data } = await supabase
          .from("profiles")
          .select("affiliate_id")
          .eq("id", user.id)
          .maybeSingle();
        if (!active) return;
        setAffiliateId(
          (
            data as { affiliate_id?: string | null } | null
          )?.affiliate_id?.trim() || null,
        );
      } catch {
        // ignore — treated as no affiliate id (the server safeguard still blocks)
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return { affiliateId, loaded };
};
