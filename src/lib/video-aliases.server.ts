// Server-only helper: maps retired YouTube ids to the video that replaced them.
// Uses the publishable (anon) client through a SECURITY DEFINER RPC that only
// returns id pairs, so it is safe to call from public share pages.

export async function resolveVideoAliasMap(
  ids: string[],
): Promise<Record<string, string>> {
  const SUPABASE_URL = process.env["SUPABASE_URL"];
  const SUPABASE_PUBLISHABLE_KEY = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return {};

  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return {};

  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          init?.headers ? (init.headers as HeadersInit) : undefined,
        );
        if (
          headers.get("Authorization") === `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
        ) {
          headers.delete("Authorization");
        }
        headers.set("apikey", SUPABASE_PUBLISHABLE_KEY);
        return fetch(input, { ...init, headers });
      },
    },
  });

  const { data, error } = await client.rpc("resolve_video_aliases", {
    _ids: unique,
  });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return {};
  }
  return data as Record<string, string>;
}
