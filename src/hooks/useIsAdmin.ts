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
//
// `isSuperAdmin` is true only for the super_admin role — used to gate
// owner-only controls (e.g. the "view as member" toggle). A super_admin
// satisfies every admin check (the database has_role() function treats
// super_admin as admin), so isAdmin/isRealAdmin are true for them too.
export const useIsAdmin = () => {
  const [isRealAdmin, setIsRealAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isContributor, setIsContributor] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { viewAsMember } = useViewAsMember();

  useEffect(() => {
    let active = true;
    (async () => {
      // Read the persisted session rather than getUser(): getUser() awaits a
      // network round-trip, and when several components mount at once the
      // later calls can resolve before the session is restored, reporting "no
      // user" and leaving that component's isAdmin stuck at false. The role
      // rows are RLS-protected, so an unverified session cannot over-report.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user ?? null;
      if (!active) return;
      if (!user) {
        setLoaded(true);
        return;
      }
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (!active) return;
      const roles = (data ?? []).map((r) => r.role);
      setIsRealAdmin(roles.includes("admin") || roles.includes("super_admin"));
      setIsSuperAdmin(roles.includes("super_admin"));
      setIsContributor(roles.includes("contributor"));
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  return {
    isAdmin: isRealAdmin && !viewAsMember,
    isRealAdmin,
    // When "view as member" is on, the super admin should see the plain
    // member experience — no super-admin controls either.
    isSuperAdmin: isSuperAdmin && !viewAsMember,
    // The real, non-overridden super-admin check — used to keep the
    // "view as member" toggle visible even while viewing as a member.
    isRealSuperAdmin: isSuperAdmin,
    // Contributors have early access to the calculator. Not affected by the
    // "view as member" override — a contributor is always a contributor.
    isContributor,
    loaded,
  };
};
