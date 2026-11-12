// Admin analytics server functions. Thin wrappers — all real work lives in
// admin.server.ts. Both are protected: requireSupabaseAuth verifies the
// caller's identity, then we check has_role('admin') before serving data.
//
// supabaseAdmin is loaded dynamically inside each handler so the .server.ts
// module never enters the client bundle graph.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getAdminDashboardData } from "@/lib/admin.server";

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data, error } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !data) {
      throw new Error("Forbidden: admin access required");
    }
    return await getAdminDashboardData();
  });

// Lightweight check used by the nav to show/hide the Admin link. Returns
// a boolean only — never returns dashboard data.
export const checkIsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const { supabaseAdmin } =
        await import("@/integrations/supabase/client.server");
      const admin = supabaseAdmin;
      const { data, error } = await admin.rpc("has_role", {
        _user_id: context.userId,
        _role: "admin",
      });
      if (error || !data) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  });
