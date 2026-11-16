// Rep-facing analytics server function. Thin wrapper — the real work lives in
// rep-dashboard.server.ts. Protected by requireSupabaseAuth so the caller's
// identity is verified, and all queries are scoped to that caller's user_id.
//
// supabaseAdmin is loaded dynamically inside the handler so the .server.ts
// module never enters the client bundle graph.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getRepDashboardData } from "@/lib/rep-dashboard.server";

export const getRepDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Verify entitlement: premium or admin. Non-paying members are blocked
    // from loading share stats server-side (the UI also hides the page).
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const [premiumRes, adminRes] = await Promise.all([
      admin.rpc("has_role", { _user_id: context.userId, _role: "premium" }),
      admin.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    const entitled =
      (!!premiumRes.data && !premiumRes.error) ||
      (!!adminRes.data && !adminRes.error);
    if (!entitled) {
      throw new Error("Forbidden: share stats are a premium feature");
    }
    return await getRepDashboardData(context.userId);
  });
