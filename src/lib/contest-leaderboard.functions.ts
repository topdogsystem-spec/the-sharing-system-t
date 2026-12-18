// Server functions for the Holiday Sharing Contest leaderboard. Thin wrappers — all
// real work lives in contest-leaderboard.server.ts.
//   - adminGetContestLeaderboard  → requireSupabaseAuth + has_role('admin');
//                                   returns counts and emails.
//   - memberGetContestLeaderboard → requireSupabaseAuth only; returns the
//                                   ranked NAMES for the home-page card, with
//                                   no counts and no emails.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  getContestLeaderboard,
  getMemberContestLeaderboard,
} from "@/lib/contest-leaderboard.server";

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

export const memberGetContestLeaderboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    return await getMemberContestLeaderboard();
  });
