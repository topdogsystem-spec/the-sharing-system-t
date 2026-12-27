// Server-only: build the membership index the contact manager uses to tell when
// a saved prospect is also a Sharing System member.
//
// Member accounts live in auth.users, which the Data API does not expose, so the
// directory comes from the service-role-only `member_email_directory` function
// (see the migration that created it). It returns each member's id, email and
// Life's Abundance rep ID, so a contact can be matched on either. Share Plus is
// decided by the same rule every other gate uses (./premium-entitlement), so the
// badge can never disagree with what the member actually gets when they sign in.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  buildMembershipIndex,
  sharePlusMemberIds,
  type MembershipIndex,
  type MemberDirectoryRow,
} from "./contact-membership";
import { isLiveSubscriptionStatus } from "./subscription-status";

type DirectoryRow = {
  user_id: string;
  email: string | null;
  affiliate_id: string | null;
};
type RoleRow = { user_id: string; role: string };
type SubscriptionRow = { user_id: string; status: string | null };

/**
 * Every member's email and rep ID, keyed for matching, with their Share Plus
 * status.
 *
 * A failure to read the directory is not fatal: the contact manager simply
 * shows no membership badges rather than failing to load.
 */
export async function loadMembershipIndex(): Promise<MembershipIndex> {
  const admin = supabaseAdmin;
  const [directoryRes, rolesRes, subsRes] = await Promise.all([
    admin.rpc("member_email_directory"),
    admin
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["premium", "admin", "super_admin"]),
    admin.from("premium_subscriptions").select("user_id, status"),
  ]);

  if (directoryRes.error) return { byEmail: new Map(), byRepId: new Map() };

  const directory: MemberDirectoryRow[] = (
    (directoryRes.data ?? []) as DirectoryRow[]
  ).map((row) => ({
    userId: row.user_id,
    email: row.email,
    repId: row.affiliate_id,
  }));

  const premiumRole: string[] = [];
  const adminRole: string[] = [];
  for (const row of (rolesRes.data ?? []) as RoleRow[]) {
    if (row.role === "premium") premiumRole.push(row.user_id);
    if (row.role === "admin" || row.role === "super_admin") {
      adminRole.push(row.user_id);
    }
  }

  const activeSubscription: string[] = [];
  for (const row of (subsRes.data ?? []) as SubscriptionRow[]) {
    if (isLiveSubscriptionStatus(row.status)) {
      activeSubscription.push(row.user_id);
    }
  }

  return buildMembershipIndex(
    directory,
    sharePlusMemberIds({ premiumRole, adminRole, activeSubscription }),
  );
}
