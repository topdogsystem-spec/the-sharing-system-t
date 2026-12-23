// Server-side enforcement of the Pages library rule: only admins and
// calculator contributors may mint a bundle that carries a page. The client
// hides the library from everyone else, but the RPC endpoint is public, so the
// same rule is checked here before any row is written.

import { PAGES_NOT_ELIGIBLE } from "./page-share-access";

export async function assertCanSharePages(userId: string): Promise<void> {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;

  const [adminRole, contributorRole] = await Promise.all([
    admin.rpc("has_role", { _user_id: userId, _role: "admin" }),
    admin.rpc("has_role", { _user_id: userId, _role: "contributor" }),
  ]);

  if (!adminRole.data && !contributorRole.data) {
    throw new Error(PAGES_NOT_ELIGIBLE);
  }
}
