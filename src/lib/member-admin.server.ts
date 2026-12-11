// Server-only helpers for removing members from the system.
//
// Two levels of removal, both super-admin only:
//   * Deactivate — bans the auth account (blocks sign-in) but keeps every row
//     and every share link intact. Reversible from our side.
//   * Delete — permanently removes the auth user. Every table that references
//     auth.users(id) does so with ON DELETE CASCADE, so the member's profile,
//     roles, favorites, reviews, submissions, release forms and share links
//     are removed with them.
//
// Both paths also stop the member's billing: any live Stripe subscription is
// canceled first, so a removed member is never charged for a site they can no
// longer sign in to. Stripe stays the source of truth for payments — we only
// cancel, never create.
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

// ---------------------------------------------------------------------------
// Billing cleanup
// ---------------------------------------------------------------------------

export type SubscriptionCancelResult = {
  // How many live subscriptions were canceled.
  canceled: number;
  // True when we actually reached Stripe and looked the member up.
  attempted: boolean;
  // Set when cancellation could not be performed (missing key, Stripe error).
  error?: string;
};

// Find the Stripe customer id for an email. Same lookup the billing portal
// uses, so a member's subscription is always found the same way.
async function findStripeCustomerIdByEmail(
  email: string,
  secretKey: string,
): Promise<string | null> {
  const url = `https://api.stripe.com/v1/customers?email=${encodeURIComponent(
    email,
  )}&limit=1`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: Array<{ id: string }> };
  const customers = json.data;
  if (!Array.isArray(customers) || customers.length === 0) return null;
  return customers[0].id;
}

// Cancel every live Stripe subscription belonging to a member, immediately.
// Best-effort: a failure is reported back to the caller (so the admin sees a
// warning) but never blocks removing the account.
export async function cancelStripeSubscriptionsForUser(
  targetUserId: string,
): Promise<SubscriptionCancelResult> {
  const secretKey = process.env["STRIPE_SECRET_KEY"];
  if (!secretKey) {
    return { canceled: 0, attempted: false, error: "Stripe is not configured" };
  }

  const admin = supabaseAdmin;
  const { data: userRes, error: userErr } =
    await admin.auth.admin.getUserById(targetUserId);
  const email = userRes?.user?.email;
  if (userErr || !email) {
    return { canceled: 0, attempted: false, error: "No email on this account" };
  }

  try {
    const customerId = await findStripeCustomerIdByEmail(email, secretKey);
    // No Stripe customer means they never paid — nothing to cancel.
    if (!customerId) return { canceled: 0, attempted: true };

    const listRes = await fetch(
      `https://api.stripe.com/v1/subscriptions?customer=${encodeURIComponent(
        customerId,
      )}&status=all&limit=100`,
      { headers: { Authorization: `Bearer ${secretKey}` } },
    );
    if (!listRes.ok) {
      return {
        canceled: 0,
        attempted: true,
        error: "Stripe lookup failed",
      };
    }

    const listJson = (await listRes.json()) as {
      data?: Array<{ id: string; status: string }>;
    };
    const live = (listJson.data ?? []).filter(
      (s) => s.status !== "canceled" && s.status !== "incomplete_expired",
    );

    let canceled = 0;
    for (const sub of live) {
      // DELETE cancels immediately rather than at period end — the member is
      // losing access now, so they should not be billed again.
      const delRes = await fetch(
        `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(sub.id)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${secretKey}` },
        },
      );
      if (delRes.ok) canceled += 1;
    }

    // Reflect the cancellation in our own records right away (the Stripe
    // webhook would do this too, but the account may be gone by then).
    if (canceled > 0) {
      await admin
        .from("user_roles")
        .delete()
        .eq("user_id", targetUserId)
        .eq("role", "premium");
      await admin.from("premium_subscriptions").upsert(
        {
          user_id: targetUserId,
          email,
          status: "canceled",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
    }

    return { canceled, attempted: true };
  } catch (err) {
    console.error("[member-admin] subscription cancel failed", err);
    return {
      canceled: 0,
      attempted: true,
      error: "Could not reach Stripe",
    };
  }
}

// ---------------------------------------------------------------------------
// Deactivate / delete
// ---------------------------------------------------------------------------

// Ban (deactivate) or unban (reactivate) a member's login. Banning blocks
// sign-in immediately while leaving all of their data untouched. Deactivating
// also cancels any live subscription, since a banned member cannot sign in to
// manage or use it.
export async function setMemberDeactivated(
  targetUserId: string,
  deactivate: boolean,
): Promise<{
  ok: true;
  subscriptionCanceled: boolean;
  subscriptionWarning?: string;
}> {
  const admin = supabaseAdmin;

  let subscriptionCanceled = false;
  let subscriptionWarning: string | undefined;
  if (deactivate) {
    const cancel = await cancelStripeSubscriptionsForUser(targetUserId);
    subscriptionCanceled = cancel.canceled > 0;
    if (cancel.error) subscriptionWarning = cancel.error;
  }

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
  return { ok: true, subscriptionCanceled, subscriptionWarning };
}

// Permanently delete the member's login account. Cancels any live subscription
// first so they are not billed after the account is gone, then removes the
// auth user — cascading to every table that references auth.users(id).
export async function deleteMemberAccount(targetUserId: string): Promise<{
  ok: true;
  subscriptionCanceled: boolean;
  subscriptionWarning?: string;
}> {
  const cancel = await cancelStripeSubscriptionsForUser(targetUserId);

  const admin = supabaseAdmin;
  const { error } = await admin.auth.admin.deleteUser(targetUserId);
  if (error) {
    throw new Error("Could not delete this member.");
  }
  return {
    ok: true,
    subscriptionCanceled: cancel.canceled > 0,
    subscriptionWarning: cancel.error,
  };
}
