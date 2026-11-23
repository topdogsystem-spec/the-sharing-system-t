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
    // For paying subscribers, admins, or users in a free promotional period,
    // return their real stats. For non-subscribers who visit the stats page,
    // return empty stats rather than throwing a 500/error so the stats page
    // can render in preview/upsell mode with the UpgradeToPremium CTA.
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
      // Return an empty stats payload so non-subscribers can see the page
      // shell along with the upgrade / promo offer, rather than a hard crash.
      return {
        totals: {
          singleShares: 0,
          bundleShares: 0,
          pageViews: 0,
          buyClicks: 0,
          learnMoreClicks: 0,
          completions: 0,
          uniqueVisitors: 0,
          purchasedCount: 0,
          totalLinks: 0,
          conversionRate: 0,
          ctr: 0,
        },
        topPages: [],
        viewsOverTime: [],
      };
    }
    return await getRepDashboardData(context.userId);
  });
