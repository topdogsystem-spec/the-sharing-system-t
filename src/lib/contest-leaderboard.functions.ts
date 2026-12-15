// Admin server function for the referral contest leaderboard. Thin wrapper —
// all real work lives in contest-leaderboard.server.ts. Protected:
// requireSupabaseAuth verifies the caller's identity, then has_role('admin')
// is checked before any data is served.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getContestLeaderboard } from "@/lib/contest-leaderboard.server";

export const adminGetContestLeaderboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !data) {
      throw new Error("Forbidden: admin access required");
    }
    return await getContestLeaderboard();
  });
