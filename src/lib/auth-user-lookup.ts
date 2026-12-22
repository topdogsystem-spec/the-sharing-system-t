// Client-safe core of the auth-user email lookup.
//
// The bug this guards against: `admin.auth.admin.listUsers()` returns ONE page
// of users (50 by default), newest first. Code that searched that single page
// for a member's email silently failed for every older member — the payment
// webhook could not grant or revoke premium for them, and the subscription
// portal reported "Could not find your account".
//
// The paging loop lives here (pure, no Supabase import) so it can be tested
// with a fake page fetcher; `auth-user-lookup.server.ts` supplies the real one.

/** Minimal shape the lookup needs from an auth user. */
export type LookupUser = { id: string; email?: string | null };

/** Fetches one page of auth users. `error` is non-null only on failure. */
export type AuthUserPageFetcher<U extends LookupUser> = (
  page: number,
  perPage: number,
) => Promise<{ users: U[]; error: string | null }>;

export const AUTH_USER_PAGE_SIZE = 200;
export const AUTH_USER_MAX_PAGES = 100;

/**
 * Searches every page of auth users for a case-insensitive email match.
 * Returns `{ user: null, error: null }` when nobody matches, and a non-null
 * `error` only when a page fetch itself failed.
 */
export async function findUserByEmailAcrossPages<U extends LookupUser>(
  email: string,
  fetchPage: AuthUserPageFetcher<U>,
): Promise<{ user: U | null; error: string | null }> {
  const target = email.trim().toLowerCase();
  if (!target) return { user: null, error: null };

  for (let page = 1; page <= AUTH_USER_MAX_PAGES; page += 1) {
    const { users, error } = await fetchPage(page, AUTH_USER_PAGE_SIZE);
    if (error) return { user: null, error };

    const match = users.find((u) => u.email?.toLowerCase() === target);
    if (match) return { user: match, error: null };

    // A short page means we reached the end of the user list.
    if (users.length < AUTH_USER_PAGE_SIZE) return { user: null, error: null };
  }

  return { user: null, error: "user list too large to search" };
}
