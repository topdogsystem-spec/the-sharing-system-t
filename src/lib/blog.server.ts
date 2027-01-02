// Server-only helpers for blog articles. The thin server-function wrappers
// live in blog.functions.ts; this module holds the database work.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { BlogPost, BlogPostSummary } from "./blog-types";
import {
  blogPageId,
  isValidBlogSlug,
  replacePageId,
  slugifyTitle,
} from "./blog-types";

type BlogRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  header_image_url: string | null;
  body: string | null;
  product_url: string | null;
  is_draft: boolean;
  created_at: string;
  updated_at: string;
};

export type BlogPostInput = {
  title: string;
  slug: string;
  excerpt: string;
  headerImageUrl: string | null;
  body: string;
  productUrl: string | null;
  isDraft: boolean;
};

const toPost = (row: BlogRow): BlogPost => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  excerpt: row.excerpt ?? "",
  headerImageUrl: row.header_image_url,
  body: row.body ?? "",
  productUrl: row.product_url,
  isDraft: row.is_draft,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toSummary = (row: BlogRow): BlogPostSummary => ({
  slug: row.slug,
  title: row.title,
  excerpt: row.excerpt ?? "",
  headerImageUrl: row.header_image_url,
  createdAt: row.created_at,
});

// Publishable (anon) server client for public reads of published articles.
// RLS hides drafts from anon, so this client can only ever see published rows.
// Handles both legacy JWT keys and opaque sb_publishable_* keys: the key goes
// in the `apikey` header and a self-referential Authorization bearer is
// stripped so PostgREST doesn't choke on a non-JWT key.
async function publicClient(): Promise<SupabaseClient | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          init?.headers ? (init.headers as HeadersInit) : undefined,
        );
        if (headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export async function listPublishedBlogPosts(): Promise<BlogPostSummary[]> {
  const supabase = await publicClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("is_draft", false)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as BlogRow[]).map(toSummary);
}

export async function getPublishedBlogPostBySlug(
  slug: string,
): Promise<BlogPost | null> {
  if (!isValidBlogSlug(slug)) return null;
  const supabase = await publicClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("is_draft", false)
    .maybeSingle();
  if (error) throw error;
  return data ? toPost(data as BlogRow) : null;
}

export async function getPublishedBlogPostsBySlugs(
  slugs: string[],
): Promise<BlogPost[]> {
  const valid = slugs.filter(isValidBlogSlug);
  if (valid.length === 0) return [];
  const supabase = await publicClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .in("slug", valid)
    .eq("is_draft", false);
  if (error) throw error;
  return ((data ?? []) as BlogRow[]).map(toPost);
}

/**
 * The page ids a share bundle carries, or null for an unknown token. The
 * bundle token is the credential a public article read is checked against:
 * only the articles a link actually carries are handed back.
 */
export async function bundlePageIdsForToken(
  token: string,
): Promise<string[] | null> {
  const supabase = await publicClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("resolve_share_bundle", {
    _token: token,
  });
  if (error || !data) return null;
  const parsed = data as { page_ids?: unknown };
  return Array.isArray(parsed.page_ids) ? (parsed.page_ids as string[]) : [];
}

/** Throws unless the caller holds the admin role (super_admin counts). */
export async function assertBlogAdmin(userId: string): Promise<void> {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden: admin access required");
}

export async function listAllBlogPosts(
  admin: SupabaseClient,
): Promise<BlogPost[]> {
  const { data, error } = await admin
    .from("blog_posts")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as BlogRow[]).map(toPost);
}

// Make the slug unique: "my-article", "my-article-2", … Never collides with
// another article's slug (the column is UNIQUE).
async function uniqueSlug(
  admin: SupabaseClient,
  desired: string,
  excludeId?: string,
): Promise<string> {
  const base = isValidBlogSlug(desired)
    ? desired
    : slugifyTitle(desired) || "article";
  let candidate = base;
  for (let i = 2; i < 100; i++) {
    let query = admin.from("blog_posts").select("id").eq("slug", candidate);
    if (excludeId) query = query.neq("id", excludeId);
    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    if (!data) return candidate;
    const suffix = `-${i}`;
    candidate = `${base.slice(0, 80 - suffix.length)}${suffix}`;
  }
  return `${base.slice(0, 70)}-${Date.now()}`;
}

export async function createBlogPost(
  admin: SupabaseClient,
  input: BlogPostInput,
  userId: string,
): Promise<BlogPost> {
  const slug = await uniqueSlug(admin, input.slug || input.title);
  const { data, error } = await admin
    .from("blog_posts")
    .insert({
      slug,
      title: input.title.trim(),
      excerpt: input.excerpt.trim(),
      header_image_url: input.headerImageUrl,
      body: input.body,
      product_url: input.productUrl,
      is_draft: input.isDraft,
      created_by: userId,
    })
    .select("*")
    .single();
  if (error) throw error;
  return toPost(data as BlogRow);
}

// An article's page id is `blog:<slug>`, and share links + favorites store that
// id. When the slug changes, move every stored reference onto the new id so a
// link that was already sent keeps opening the article.
export async function repointBlogPageId(
  admin: SupabaseClient,
  oldId: string,
  newId: string,
): Promise<void> {
  const { data: bundles, error } = await admin
    .from("share_bundles")
    .select("token, page_ids")
    .contains("page_ids", [oldId]);
  if (error) throw error;
  for (const bundle of (bundles ?? []) as {
    token: string;
    page_ids: string[] | null;
  }[]) {
    const next = replacePageId(bundle.page_ids ?? [], oldId, newId);
    const { error: updateError } = await admin
      .from("share_bundles")
      .update({ page_ids: next })
      .eq("token", bundle.token);
    if (updateError) throw updateError;
  }
  const { error: favError } = await admin
    .from("favorites")
    .update({ video_id: newId })
    .eq("video_id", oldId);
  if (favError) throw favError;
}

export async function updateBlogPost(
  admin: SupabaseClient,
  id: string,
  input: BlogPostInput,
): Promise<BlogPost> {
  // Read the current slug first: a slug change has to carry the share links
  // that already point at the article.
  const { data: before, error: beforeError } = await admin
    .from("blog_posts")
    .select("slug")
    .eq("id", id)
    .maybeSingle();
  if (beforeError) throw beforeError;

  const slug = await uniqueSlug(admin, input.slug || input.title, id);
  const { data, error } = await admin
    .from("blog_posts")
    .update({
      slug,
      title: input.title.trim(),
      excerpt: input.excerpt.trim(),
      header_image_url: input.headerImageUrl,
      body: input.body,
      product_url: input.productUrl,
      is_draft: input.isDraft,
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  const post = toPost(data as BlogRow);

  const previousSlug = (before as { slug: string } | null)?.slug;
  if (previousSlug && previousSlug !== post.slug) {
    await repointBlogPageId(
      admin,
      blogPageId(previousSlug),
      blogPageId(post.slug),
    );
  }
  return post;
}

export async function deleteBlogPost(
  admin: SupabaseClient,
  id: string,
): Promise<void> {
  const { error } = await admin.from("blog_posts").delete().eq("id", id);
  if (error) throw error;
}

export async function setBlogPostPublished(
  admin: SupabaseClient,
  id: string,
  published: boolean,
): Promise<BlogPost> {
  const { data, error } = await admin
    .from("blog_posts")
    .update({ is_draft: !published })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return toPost(data as BlogRow);
}
