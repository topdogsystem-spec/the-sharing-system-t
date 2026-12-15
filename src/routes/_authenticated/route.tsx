import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { ContestAnnouncementPopup } from "@/components/ContestAnnouncementPopup";

// Bump this when the Responsible Sharing Agreement is updated; existing
// members will be asked to re-accept the new version.
const CURRENT_AGREEMENT_VERSION = "2";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });

    // Require a completed profile before granting access to the library.
    const { data: profile } = await supabase
      .from("profiles")
      .select("first_name, last_name")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profile || !profile.first_name || !profile.last_name) {
      throw redirect({ to: "/complete-profile" });
    }

    // Require acceptance of the current Responsible Sharing Agreement.
    const { data: acceptance } = await supabase
      .from("agreement_acceptances")
      .select("id")
      .eq("user_id", data.user.id)
      .eq("agreement_version", CURRENT_AGREEMENT_VERSION)
      .maybeSingle();

    if (!acceptance) {
      throw redirect({ to: "/accept-agreement" });
    }

    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

// Shared shell for every signed-in page. The contest announcement popup lives
// here so it appears on whichever page the member lands on after signing in.
function AuthenticatedLayout() {
  return (
    <>
      <Outlet />
      <ContestAnnouncementPopup />
    </>
  );
}
