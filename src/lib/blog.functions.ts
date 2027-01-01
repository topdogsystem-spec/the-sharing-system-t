// Blog article server functions. Thin wrappers only — the database work lives
// in blog.server.ts.
//
// Public reads (listPublishedBlogPosts, getBlogPostBySlug, getBlogPostsBySlugs)
// run through the publishable client and RLS, so drafts are never visible.
// Admin writes verify has_role('admin') for the signed-in caller first.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assertBlogAdmin,
  createBlogPost as createPost,
  deleteBlogPost as deletePost,
  getPublishedBlogPostBySlug as getPublishedBySlug,
  getPublishedBlogPostsBySlugs as getPublishedBySlugs,
  listAllBlogPosts as listAllPosts,
  listPublishedBlogPosts as listPublishedPosts,
  setBlogPostPublished as setPublished,
  updateBlogPost as updatePost,
} from "./blog.server";

// PUBLIC — published articles for the Pages library cards.
export const listPublishedBlogPosts = createServerFn({ method: "GET" }).handler(
  async () => {
    return listPublishedPosts();
  },
);

// PUBLIC — one published article for /blog/<slug>.
export const getBlogPostBySlug = createServerFn({ method: "GET" })
  .validator((data) =>
    z
      .object({
        slug: z
          .string()
          .min(1)
          .max(80)
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return getPublishedBySlug(data.slug);
  });

// PUBLIC — several published articles at once (the slides of a shared bundle).
export const getBlogPostsBySlugs = createServerFn({ method: "GET" })
  .validator((data) =>
    z
      .object({
        slugs: z.array(z.string().min(1).max(80)).max(20),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return getPublishedBySlugs(data.slugs);
  });

// ADMIN — every article, drafts included.
export const adminListBlogPosts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertBlogAdmin(context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    return listAllPosts(supabaseAdmin);
  });

// ADMIN — create an article (draft or published).
export const adminCreateBlogPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        title: z.string().min(1).max(200),
        slug: z
          .string()
          .min(1)
          .max(80)
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
        excerpt: z.string().max(300).optional().default(""),
        headerImageUrl: z
          .string()
          .url()
          .max(1000)
          .nullable()
          .optional()
          .default(null),
        body: z.string().min(1).max(200000),
        productUrl: z
          .string()
          .url()
          .max(1000)
          .nullable()
          .optional()
          .default(null),
        isDraft: z.boolean().optional().default(true),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertBlogAdmin(context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    return createPost(supabaseAdmin, data, context.userId);
  });

// ADMIN — update an article.
export const adminUpdateBlogPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().min(1).max(200),
        slug: z
          .string()
          .min(1)
          .max(80)
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
        excerpt: z.string().max(300).optional().default(""),
        headerImageUrl: z
          .string()
          .url()
          .max(1000)
          .nullable()
          .optional()
          .default(null),
        body: z.string().min(1).max(200000),
        productUrl: z
          .string()
          .url()
          .max(1000)
          .nullable()
          .optional()
          .default(null),
        isDraft: z.boolean().optional().default(true),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertBlogAdmin(context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { id, ...input } = data;
    return updatePost(supabaseAdmin, id, input);
  });

// ADMIN — delete an article.
export const adminDeleteBlogPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertBlogAdmin(context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await deletePost(supabaseAdmin, data.id);
    return { ok: true };
  });

// ADMIN — publish or unpublish an article.
export const adminSetBlogPostPublished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ id: z.string().uuid(), published: z.boolean() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertBlogAdmin(context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    return setPublished(supabaseAdmin, data.id, data.published);
  });
