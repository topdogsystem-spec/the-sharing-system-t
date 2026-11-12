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
    return await getRepDashboardData(context.userId);
  });
