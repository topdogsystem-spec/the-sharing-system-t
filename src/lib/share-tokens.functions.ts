// Opaque share tokens for premium video-page sharing.
//
// A rep mints a short token tied to their account + a video. The public video
// page resolves the token server-side to the rep's affiliate id — the raw
// affiliate id never appears in the share URL, so a non-entitled rep cannot
// self-credit by editing the link.
//
// mintShareToken is protected (requireSupabaseAuth + admin check).
// resolveShareToken is public (the video page is public) and returns only the
// affiliate id — no PII.
// updateShareRecipientName is protected (requireSupabaseAuth + admin check) and
// tags a minted token with the name of the person the rep is sharing with.
// addShareToContacts is protected too, and is the only path that turns that
// name into a saved contact — the member has to answer "yes" to it.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { bundleMessageSchema } from "@/lib/share-bundle-schema";

// Mint (or reuse) an opaque share token for the signed-in rep + a video.
// Only entitled reps (admin today; premium once payments are wired) can mint.
export const mintShareToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        youtubeId: z.string().min(1).max(64),
        // When sharing to a saved contact, the link is attributed to them.
        contactId: z.string().uuid().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Verify entitlement: the caller must have either the 'premium' role
    // (paid subscriber) or the 'admin' role. Admins always get full access.
    // Shared entitlement rule (premium role OR admin OR active subscription),
    // so a paying subscriber is never refused here while the client shows them
    // the Sharing Plus Link button.
    const { assertShareEntitled } =
      await import("./premium-entitlement.server");
    await assertShareEntitled(context.userId);

    // Safeguard: the rep must have entered their Life's Abundance rep id
    // before they can mint a credit-bearing share link. The shared page's
    // Buy Now button appends ?realname=<affiliate_id>; without it the sale
    // isn't credited, so refuse to mint rather than ship an uncredited link.
    const { data: profileRow } = await admin
      .from("profiles")
      .select("affiliate_id")
      .eq("id", context.userId)
      .maybeSingle();
    const affiliateId =
      (
        profileRow as { affiliate_id?: string | null } | null
      )?.affiliate_id?.trim() || null;
    if (!affiliateId) {
      throw new Error("NO_AFFILIATE_ID");
    }

    // A link shared to a saved contact gets its own token, so that contact's
    // engagement stays separate from every other prospect who got the same
    // video. Without a contact, reuse the existing token for this (rep, video)
    // pair so generic links stay stable.
    let contactName: string | null = null;
    if (data.contactId) {
      const { contactNameForOwner } = await import("./contacts.server");
      contactName = await contactNameForOwner(context.userId, data.contactId);
      if (!contactName) throw new Error("CONTACT_NOT_FOUND");
    } else {
      const { data: existing } = await admin
        .from("share_tokens")
        .select("token")
        .eq("user_id", context.userId)
        .eq("youtube_id", data.youtubeId)
        .is("contact_id", null)
        .maybeSingle();
      if (existing?.token) return existing.token as string;
    }

    // Mint a new opaque token (16 hex chars ≈ 64 bits — unguessable). Retry on
    // the astronomically unlikely unique collision.
    for (let attempt = 0; attempt < 3; attempt++) {
      const token = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      const { error } = await admin.from("share_tokens").insert({
        token,
        user_id: context.userId,
        youtube_id: data.youtubeId,
        // Snapshot the affiliate id at mint time so this link stays
        // credited even if the rep later clears their profile field.
        snapshot_affiliate_id: affiliateId,
        contact_id: data.contactId ?? null,
        recipient_name: contactName,
      });
      if (!error) return token;
    }
    throw new Error("Could not create share token");
  });

// Public: resolve an opaque share token to the sharing rep's affiliate id.
// Returns null for unknown/invalid tokens. No PII is exposed — the affiliate
// id is already public in Buy Now URLs.
export const resolveShareToken = createServerFn({ method: "GET" })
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

    const { data: result, error } = await supabase.rpc("resolve_share_token", {
      _token: data.token,
    });
    if (error || !result) return null;
    const parsed = result as {
      affiliate_id?: string | null;
      title?: string | null;
    };
    return {
      affiliateId: parsed.affiliate_id ?? null,
      title: parsed.title ?? null,
    };
  });

// Protected: tag a minted share token (or bundle) with the name of the person
// the rep is sharing with, and/or the page title. Called after the link is
// copied, as an optional last step. The recipient name is stored on the token
// row and surfaced on the rep's My Share Stats dashboard so they can see which
// contacts are engaging. The title is shown on the shared page + link preview.
export const updateShareRecipientName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        token: z.string().min(1).max(64),
        pageType: z.enum(["video", "bundle"]),
        recipientName: z.string().max(100).optional(),
        title: bundleMessageSchema.optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Verify entitlement — same gate as minting (premium or admin).
    const { assertShareEntitled } =
      await import("./premium-entitlement.server");
    await assertShareEntitled(context.userId);

    const table = data.pageType === "video" ? "share_tokens" : "share_bundles";
    const recipientName = data.recipientName?.trim() || null;
    const title = data.title?.trim() || null;

    // Only update fields that were provided. Both tables share these columns.
    const updateRow: {
      recipient_name?: string | null;
      title?: string | null;
      contact_id?: string | null;
    } = {};
    if (data.recipientName !== undefined)
      updateRow.recipient_name = recipientName;
    if (data.title !== undefined) updateRow.title = title;

    // The name is stored on the link only. It does NOT create a contact: the
    // member is asked "Add this person to your contacts?" at the end of the
    // share dialog, and only a "yes" there (addShareToContacts) saves them.
    // Typing a name used to save a contact automatically, which filled the
    // Contact Manager — and its Videos Sent list — with people the member never
    // meant to track.

    if (Object.keys(updateRow).length === 0) return;
    await admin
      .from(table)
      .update(updateRow)
      .eq("token", data.token)
      .eq("user_id", context.userId);
  });

// Protected: the "yes" answer to the share dialog's last question — save the
// person the link was sent to as a contact and attribute the link to them, so
// the Contact Manager shows the send and its engagement. Saying "no" marks the
// link untracked (see markShareUntracked) so it appears in neither place.
export const addShareToContacts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        token: z.string().min(1).max(64),
        pageType: z.enum(["video", "bundle"]),
        name: z.string().trim().min(1).max(100),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    // Same entitlement gate as minting: only a member who can create share
    // links can attribute one to a contact.
    const { assertShareEntitled } =
      await import("./premium-entitlement.server");
    await assertShareEntitled(context.userId);

    const { attachShareToContact } = await import("./contacts.server");
    const result = await attachShareToContact(
      context.userId,
      data.token,
      data.pageType,
      data.name,
    );
    if (!result.ok) throw new Error("CONTACT_NOT_SAVED");
    return { contactId: result.contactId };
  });

// Protected: the "no" answer to the share dialog's last question. The member
// does not want this person tracked, so the link is marked untracked: it keeps
// working for whoever received it, but it never appears in Videos Sent (or its
// totals) and no contact is created. Only links that are not already attributed
// to a saved contact are touched, so a decline can never detach one.
export const markShareUntracked = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        token: z.string().min(1).max(64),
        pageType: z.enum(["video", "bundle"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Verify entitlement — same gate as minting (premium or admin).
    const { assertShareEntitled } =
      await import("./premium-entitlement.server");
    await assertShareEntitled(context.userId);

    const table = data.pageType === "video" ? "share_tokens" : "share_bundles";
    await admin
      .from(table)
      .update({ tracked: false, recipient_name: null })
      .eq("token", data.token)
      .eq("user_id", context.userId)
      .is("contact_id", null);
  });

// Protected: delete a minted share token (or bundle) along with its associated
// analytics events. Scoped to the calling rep so a link can only be deleted by
// its owner. Removes the row from the Videos Sent dashboard.
export const deleteShareToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        token: z.string().min(1).max(64),
        pageType: z.enum(["video", "bundle"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Verify entitlement — same gate as minting (premium or admin).
    const { assertShareEntitled } =
      await import("./premium-entitlement.server");
    await assertShareEntitled(context.userId);

    const table = data.pageType === "video" ? "share_tokens" : "share_bundles";
    // Delete the share link and its associated analytics events, both scoped to
    // the calling rep so a token can only be deleted by its owner.
    await Promise.all([
      admin
        .from(table)
        .delete()
        .eq("token", data.token)
        .eq("user_id", context.userId),
      admin
        .from("share_page_events")
        .delete()
        .eq("share_token", data.token)
        .eq("user_id", context.userId),
    ]);
  });

// Protected: toggle the 'purchased' flag on a minted share token or bundle so
// the rep can manually record that the recipient became a customer. Scoped to
// the calling rep so a link can only be toggled by its owner. Drives the
// customer-conversion rate (purchased links / total links) on My Sharing Stats.
export const toggleSharePurchased = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        token: z.string().min(1).max(64),
        pageType: z.enum(["video", "bundle"]),
        purchased: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Verify entitlement — same gate as minting (premium or admin).
    const { assertShareEntitled } =
      await import("./premium-entitlement.server");
    await assertShareEntitled(context.userId);

    const table = data.pageType === "video" ? "share_tokens" : "share_bundles";
    await admin
      .from(table)
      .update({ purchased: data.purchased })
      .eq("token", data.token)
      .eq("user_id", context.userId);
  });

// Protected: re-credit ALL of the calling rep's existing share links (tokens +
// bundles) with their current profile affiliate id. This is the escape hatch
// for a member who intentionally changed reps (or corrected a wrong id) and
// wants the new id applied to every link they've already shared. New links
// minted after this point automatically carry the snapshot (see mintShareToken
// / mintShareBundle), so this is only needed for legacy links.
export const recreditShareLinks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Verify entitlement — same shared gate as every other Share Plus action
    // (premium role OR active subscription OR admin). Using the shared rule
    // keeps a paying subscriber from being refused here while the client shows
    // them the Sharing Plus Link button.
    const { assertShareEntitled } =
      await import("./premium-entitlement.server");
    await assertShareEntitled(context.userId);

    // The rep must have a current affiliate id to re-credit with.
    const { data: profileRow } = await admin
      .from("profiles")
      .select("affiliate_id")
      .eq("id", context.userId)
      .maybeSingle();
    const affiliateId =
      (
        profileRow as { affiliate_id?: string | null } | null
      )?.affiliate_id?.trim() || null;
    if (!affiliateId) {
      throw new Error("NO_AFFILIATE_ID");
    }

    // Back-fill the snapshot on every existing link the rep owns.
    await Promise.all([
      admin
        .from("share_tokens")
        .update({ snapshot_affiliate_id: affiliateId })
        .eq("user_id", context.userId),
      admin
        .from("share_bundles")
        .update({ snapshot_affiliate_id: affiliateId })
        .eq("user_id", context.userId),
    ]);

    return { recredited: true };
  });
