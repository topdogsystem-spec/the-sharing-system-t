// Server functions for the editable per-video product links.
// Thin wrappers — all real work lives in video-page-links.server.ts.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  deleteVideoPageLinkAdmin,
  fetchVideoPageLinks,
  listVideoPageLinksAdmin,
  requireSuperAdmin,
  saveVideoPageLinkAdmin,
} from "./video-page-links.server";

const youtubeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

const productUrlSchema = z
  .string()
  .trim()
  .min(8)
  .max(500)
  .refine((value) => /^https?:\/\/\S+$/i.test(value), {
    message: "Enter a full link starting with http:// or https://",
  });

/** Public: every edited link, keyed by YouTube id. Empty when none exist. */
export const getVideoPageLinks = createServerFn({ method: "GET" }).handler(
  async () => {
    return fetchVideoPageLinks();
  },
);

/** Super admin: list every stored link. */
export const adminListVideoPageLinks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireSuperAdmin(supabaseAdmin, context.userId);
    return listVideoPageLinksAdmin(supabaseAdmin);
  });

/** Super admin: save the link for one video. */
export const adminSaveVideoPageLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({ youtubeId: youtubeIdSchema, productUrl: productUrlSchema })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireSuperAdmin(supabaseAdmin, context.userId);
    return saveVideoPageLinkAdmin(
      supabaseAdmin,
      context.userId,
      data.youtubeId,
      data.productUrl,
    );
  });

/** Super admin: drop the stored link so the built-in default applies again. */
export const adminResetVideoPageLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ youtubeId: youtubeIdSchema }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireSuperAdmin(supabaseAdmin, context.userId);
    await deleteVideoPageLinkAdmin(supabaseAdmin, data.youtubeId);
    return { ok: true };
  });
