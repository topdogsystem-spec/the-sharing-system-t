// Admin analytics server functions. Thin wrappers — all real work lives in
// admin.server.ts. Both are protected: requireSupabaseAuth verifies the
// caller's identity, then we check has_role('admin') before serving data.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getAdminDashboardData } from "@/lib/admin.server";

// Verify the caller is an admin using the security-definer has_role fn.
// Uses the admin client (bypasses RLS) to read user_roles — this is an
// authorization decision on a verified identity, which is the intended
// use of the admin client.
async function requireAdmin(userId: string) {
  const admin = supabaseAdmin;
  const { data, error } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !data) {
    throw new Error("Forbidden: admin access required");
  }
}

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.userId);
    return await getAdminDashboardData();
  });

// Lightweight check used by the nav to show/hide the Admin link. Returns
// a boolean only — never returns dashboard data.
export const checkIsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      await requireAdmin(context.userId);
      return true;
    } catch {
      return false;
    }
  });
