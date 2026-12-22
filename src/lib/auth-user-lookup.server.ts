// Server-only helpers for looking up Cloud auth users by id or email.
//
// Why this module exists: `admin.auth.admin.listUsers()` returns ONE page of
// 50 users (newest first) and silently ignores everyone beyond it. Any lookup
// that assumed the whole user table was in that first page quietly failed for
// older members — the subscription portal reported "Could not find your
// account", and the payment webhook could not grant or revoke premium for
// them. These helpers do an exact id lookup or page through every user.

import type { User } from "@supabase/supabase-js";
import {
  AUTH_USER_PAGE_SIZE,
  findUserByEmailAcrossPages,
} from "./auth-user-lookup";

export type AuthUserLookup = {
  user: User | null;
  /** Non-null only when the lookup itself failed (not when nobody matched). */
  error: string | null;
};

/** Exact lookup by auth user id — no pagination involved. */
export async function findAuthUserById(
  userId: string,
): Promise<AuthUserLookup> {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error) return { user: null, error: error.message };
  return { user: data?.user ?? null, error: null };
}

/** Case-insensitive lookup by email, paging through every auth user. */
export async function findAuthUserByEmail(
  email: string,
): Promise<AuthUserLookup> {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;

  return findUserByEmailAcrossPages<User>(email, async (page, perPage) => {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: perPage || AUTH_USER_PAGE_SIZE,
    });
    if (error) return { users: [], error: error.message };
    return { users: (data?.users ?? []) as User[], error: null };
  });
}
