import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useViewAsMember } from "@/hooks/useViewAsMember";

// Reads the signed-in member's own roles (RLS allows owners to read their
// own user_roles rows). Returns whether they have the admin role — used to
// show/hide the Admin link in the nav.
//
// `isRealAdmin` is the un-overridden value (used to show the "view as
// member" toggle). `isAdmin` is the EFFECTIVE value: false when an admin
// has flipped on "view as member" mode so they see the member experience.
export const useIsAdmin = () => {
  const [isRealAdmin, setIsRealAdmin] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { viewAsMember } = useViewAsMember();

  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        setLoaded(true);
        return;
      }
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      if (!active) return;
      setIsRealAdmin(!!data);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  return { isAdmin: isRealAdmin && !viewAsMember, isRealAdmin, loaded };
};
