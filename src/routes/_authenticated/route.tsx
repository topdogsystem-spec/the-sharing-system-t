import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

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

    return { user: data.user };
  },
  component: () => <Outlet />,
});
