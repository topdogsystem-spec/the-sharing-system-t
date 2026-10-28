import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Reads the signed-in member's own roles (RLS allows owners to read their
// own user_roles rows). Returns whether they have the admin role — used to
// show/hide the Admin link in the nav.
export const useIsAdmin = () => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loaded, setLoaded] = useState(false);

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
      setIsAdmin(!!data);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  return { isAdmin, loaded };
};
