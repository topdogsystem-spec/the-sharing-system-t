// Opaque share bundles for premium multi-video sharing.
//
// A rep selects up to 4 items — videos and/or pages — and mints a single
// opaque token tied to their account + that ordered selection. The public
// /b/<token> page resolves the token server-side to the rep's affiliate id +
// the video ids + the page ids — the raw affiliate id never appears in the
// share URL, so a non-entitled rep cannot self-credit by editing the link.
//
// mintShareBundle is protected (requireSupabaseAuth + entitlement check).
// resolveShareBundle is public (the bundle page is public) and returns only
// the affiliate id + ids — no PII.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  bundleMessageSchema,
  bundleSelectionSchema,
} from "@/lib/share-bundle-schema";

// Mint an opaque share-bundle token for the signed-in rep + their selection.
// Video-only bundles keep the Sharing Plus gate (premium / subscription /
// admin). A bundle that carries a page is part of the Pages library trial, so
// it is limited to admins and calculator contributors instead.
export const mintShareBundle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    bundleSelectionSchema
      .and(
        z.object({
          title: bundleMessageSchema.optional(),
          // When sharing to a saved contact, the bundle is attributed to them.
          contactId: z.string().uuid().optional(),
        }),
      )
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    const videoIds = data.videoIds;
    const pageIds = data.pageIds;

    if (pageIds.length > 0) {
      // Pages library: admins + calculator contributors only, for now.
      const { assertCanSharePages } =
        await import("./page-share-access.server");
      await assertCanSharePages(context.userId);
    } else {
      // Verify entitlement: the caller must have either the 'premium' role
      // (paid subscriber) or the 'admin' role. Admins always get full access.
      const { assertShareEntitled } =
        await import("./premium-entitlement.server");
      await assertShareEntitled(context.userId);
    }

    // Safeguard: the rep must have entered their Life's Abundance rep id
    // before they can mint a credit-bearing share bundle. The shared page's
    // Buy Now button appends ?realname=<affiliate_id>; without it the sale
    // isn't credited, so refuse to mint rather than ship an uncredited link.
    // A page-only bundle carries no Buy Now button, so it needs no rep id.
    let affiliateId: string | null = null;
    if (videoIds.length > 0) {
      const { data: profileRow } = await admin
        .from("profiles")
        .select("affiliate_id")
        .eq("id", context.userId)
        .maybeSingle();
      affiliateId =
        (
          profileRow as { affiliate_id?: string | null } | null
        )?.affiliate_id?.trim() || null;
      if (!affiliateId) {
        throw new Error("NO_AFFILIATE_ID");
      }
    }

    const titleVal = data.title?.trim() || null;

    // Attribute the bundle to a saved contact when one was chosen, so the
    // contact manager can show what was sent to them and their engagement.
    let contactName: string | null = null;
    if (data.contactId) {
      const { contactNameForOwner } = await import("./contacts.server");
      contactName = await contactNameForOwner(context.userId, data.contactId);
      if (!contactName) throw new Error("CONTACT_NOT_FOUND");
    }

    // Mint a new opaque token (16 hex chars ≈ 64 bits — unguessable). Retry on
    // the astronomically unlikely unique collision.
    for (let attempt = 0; attempt < 3; attempt++) {
      const token = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      const { error } = await admin.from("share_bundles").insert({
        token,
        user_id: context.userId,
        video_ids: videoIds,
        page_ids: pageIds,
        title: titleVal,
        // Snapshot the affiliate id at mint time so this link stays
        // credited even if the rep later clears their profile field.
        snapshot_affiliate_id: affiliateId,
        contact_id: data.contactId ?? null,
        recipient_name: contactName,
      });
      if (!error) return token;
    }
    throw new Error("Could not create share bundle token");
  });

// Public: resolve an opaque share-bundle token to the sharing rep's affiliate
// id + the ordered video and page ids. Returns null for unknown/invalid
// tokens. No PII is exposed — the affiliate id is already public in Buy Now
// URLs.
export const resolveShareBundle = createServerFn({ method: "GET" })
  .validator((data) =>
    z.object({ token: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data }) => {
    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;

    // Publishable (anon) server client for the public read-only RPC. Handles
    // both legacy JWT keys and the new opaque sb_publishable_* keys: the key
    // always goes in the `apikey` header, and a self-referential Authorization
    // bearer is stripped so PostgREST doesn't choke on a non-JWT key.
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(
            init?.headers ? (init.headers as HeadersInit) : undefined,
          );
          if (
            headers.get("Authorization") ===
            `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
          ) {
            headers.delete("Authorization");
          }
          headers.set("apikey", SUPABASE_PUBLISHABLE_KEY);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const { data: result, error } = await supabase.rpc("resolve_share_bundle", {
      _token: data.token,
    });
    if (error || !result) return null;
    const parsed = result as {
      affiliate_id?: string | null;
      video_ids?: string[];
      page_ids?: string[];
      title?: string | null;
    };
    const rawIds = Array.isArray(parsed.video_ids) ? parsed.video_ids : [];
    // Swap any retired video ids for their current replacements so bundles
    // created before a video was replaced keep playing the current upload.
    const { resolveVideoAliasMap } = await import("@/lib/video-aliases.server");
    const aliases = await resolveVideoAliasMap(rawIds);
    return {
      affiliateId: parsed.affiliate_id ?? null,
      videoIds: rawIds.map((id) => aliases[id] ?? id),
      pageIds: Array.isArray(parsed.page_ids) ? parsed.page_ids : [],
      title: parsed.title ?? null,
    };
  });
