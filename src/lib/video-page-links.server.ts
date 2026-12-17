// Server-only helpers for the editable per-video product links.
//
// The static map in productLinks.ts is the fallback; rows in the
// video_page_links table override it. Public pages read the overrides through
// the publishable (anon) client — the table has a public SELECT policy and
// holds only public product URLs. Writes go through the admin client after a
// verified super-admin check.

import type { SupabaseClient } from "@supabase/supabase-js";

export type VideoPageLinkRow = {
  youtubeId: string;
  productUrl: string;
  updatedAt: string | null;
};

/** Build a publishable-key client with no session persistence. */
async function publishableClient(): Promise<SupabaseClient | null> {
  const SUPABASE_URL = process.env["SUPABASE_URL"];
  const SUPABASE_PUBLISHABLE_KEY = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;

  const { createClient } = await import("@supabase/supabase-js");
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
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
}

/**
 * Public read of every edited link, keyed by YouTube id. Never throws — a
 * failure just means the static defaults are used.
 */
export async function fetchVideoPageLinks(): Promise<Record<string, string>> {
  try {
    const client = await publishableClient();
    if (!client) return {};
    const { data, error } = await client
      .from("video_page_links")
      .select("youtube_id, product_url");
    if (error || !data) return {};
    const map: Record<string, string> = {};
    for (const row of data as { youtube_id: string; product_url: string }[]) {
      if (row.youtube_id && row.product_url) {
        map[row.youtube_id] = row.product_url;
      }
    }
    return map;
  } catch {
    return {};
  }
}

/** Throw unless the caller holds the super_admin role. */
export async function requireSuperAdmin(
  admin: SupabaseClient,
  userId: string,
): Promise<void> {
  const { data, error } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "super_admin",
  });
  if (error || !data) {
    throw new Error("Forbidden: super admin access required");
  }
}

/** Every stored link, newest edit first. */
export async function listVideoPageLinksAdmin(
  admin: SupabaseClient,
): Promise<VideoPageLinkRow[]> {
  const { data, error } = await admin
    .from("video_page_links")
    .select("youtube_id, product_url, updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw new Error("Could not load the saved video links.");
  return (data ?? []).map((row) => ({
    youtubeId: row.youtube_id,
    productUrl: row.product_url,
    updatedAt: row.updated_at ?? null,
  }));
}

/** Insert or replace the link for one video. */
export async function saveVideoPageLinkAdmin(
  admin: SupabaseClient,
  userId: string,
  youtubeId: string,
  productUrl: string,
): Promise<VideoPageLinkRow> {
  const { data, error } = await admin
    .from("video_page_links")
    .upsert(
      {
        youtube_id: youtubeId,
        product_url: productUrl,
        updated_by: userId,
      },
      { onConflict: "youtube_id" },
    )
    .select("youtube_id, product_url, updated_at")
    .maybeSingle();
  if (error || !data) throw new Error("Could not save that link.");
  return {
    youtubeId: data.youtube_id,
    productUrl: data.product_url,
    updatedAt: data.updated_at ?? null,
  };
}

/** Remove the stored link so the video falls back to its built-in default. */
export async function deleteVideoPageLinkAdmin(
  admin: SupabaseClient,
  youtubeId: string,
): Promise<void> {
  const { error } = await admin
    .from("video_page_links")
    .delete()
    .eq("youtube_id", youtubeId);
  if (error) throw new Error("Could not reset that link.");
}
