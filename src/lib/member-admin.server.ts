// Server-only helpers for removing members from the system.
//
// Two levels of removal, both super-admin only:
//   * Deactivate — bans the auth account (blocks sign-in) but keeps every row
//     and every share link intact. Fully reversible.
//   * Delete — permanently removes the auth user. Every table that references
//     auth.users(id) does so with ON DELETE CASCADE, so the member's profile,
//     roles, favorites, reviews, submissions, release forms and share links
//     are removed with them.
//
// Deactivation state lives on the auth user itself (banned_until), so no
// schema change is needed and the member list can tell who is deactivated.

import { supabaseAdmin } from "@/integrations/supabase/client.server";

// ~100 years. Supabase's ban_duration is a Postgres interval string.
const BAN_FOREVER = "876000h";

// Verify the caller is a super_admin and return the admin client. Regular
// admins must not be able to remove members.
export async function requireSuperAdmin(userId: string) {
  const admin = supabaseAdmin;
  const { data, error } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "super_admin",
  });
  if (error || !data) {
    throw new Error("Forbidden: super-admin access required");
  }
  return admin;
}

// Verify the caller is at least an admin. Used for reads that any admin may
// make (e.g. which members are deactivated).
export async function requireAdmin(userId: string) {
  const admin = supabaseAdmin;
  const { data, error } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !data) {
    throw new Error("Forbidden: admin access required");
  }
  return admin;
}

// Refuse to act on another super admin — protects the owner account(s) from
// being locked out or deleted by mistake.
export async function assertNotSuperAdmin(targetUserId: string) {
  const admin = supabaseAdmin;
  const { data } = await admin.rpc("has_role", {
    _user_id: targetUserId,
    _role: "super_admin",
  });
  if (data) {
    throw new Error("Super-admin accounts cannot be removed.");
  }
}

// Every member whose login is currently banned (deactivated). Paginated so the
// whole member base is covered, not just the first page.
export async function listDeactivatedUserIds(): Promise<string[]> {
  const admin = supabaseAdmin;
  const PAGE_SIZE = 1000;
  const ids: string[] = [];
  const now = Date.now();
  let page = 1;
  for (let i = 0; i < 100; i++) {
    const res = await admin.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    const users = (res.data?.users ?? []) as {
      id: string;
      banned_until?: string | null;
    }[];
    for (const u of users) {
      if (u.banned_until && new Date(u.banned_until).getTime() > now) {
        ids.push(u.id);
      }
    }
    if (users.length < PAGE_SIZE) break;
    page += 1;
  }
  return ids;
}

// Ban (deactivate) or unban (reactivate) a member's login. Banning blocks
// sign-in immediately while leaving all of their data untouched.
export async function setMemberDeactivated(
  targetUserId: string,
  deactivate: boolean,
): Promise<"ok"> {
  const admin = supabaseAdmin;
  const { error } = await admin.auth.admin.updateUserById(targetUserId, {
    ban_duration: deactivate ? BAN_FOREVER : "none",
  });
  if (error) {
    throw new Error(
      deactivate
        ? "Could not deactivate this member."
        : "Could not reactivate this member.",
    );
  }
  return "ok";
}

// Permanently delete the member's login account. Cascades to every table that
// references auth.users(id).
export async function deleteMemberAccount(targetUserId: string): Promise<"ok"> {
  const admin = supabaseAdmin;
  const { error } = await admin.auth.admin.deleteUser(targetUserId);
  if (error) {
    throw new Error("Could not delete this member.");
  }
  return "ok";
}
