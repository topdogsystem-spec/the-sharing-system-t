// Public server function that records a view, Buy Now click, or video
// completion on a premium share page (/v/<id> or /b/<token>), attributed to
// the sharing rep through their opaque token. The token is resolved to the
// rep's user_id server-side via the admin client — the user_id never leaves
// the server, and the public page never sees it. No auth middleware: share
// pages are public, so the prospect viewing the page is not signed in.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const recordSharePageEvent = createServerFn({ method: "POST" })
  .validator((data) =>
    z
      .object({
        token: z.string().min(1).max(64),
        pageType: z.enum(["video", "bundle"]),
        eventType: z.enum(["view", "buy_click", "completion", "learn_more"]),
        youtubeId: z.string().max(64).optional(),
        visitorId: z.string().max(64).optional(),
        watchPct: z.number().min(0).max(1).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Resolve the opaque token to the owning rep's user_id. The table differs
    // by page type; both are looked up server-side only.
    let userId: string | null = null;
    if (data.pageType === "video") {
      const { data: row } = await admin
        .from("share_tokens")
        .select("user_id")
        .eq("token", data.token)
        .maybeSingle();
      userId = (row as { user_id?: string } | null)?.user_id ?? null;
    } else {
      const { data: row } = await admin
        .from("share_bundles")
        .select("user_id")
        .eq("token", data.token)
        .maybeSingle();
      userId = (row as { user_id?: string } | null)?.user_id ?? null;
    }

    // Unknown / invalid token — nothing to attribute, silently ignore.
    if (!userId) return;

    // Dedupe per-visitor events so a single recipient refreshing the page
    // (or re-watching the video) cannot inflate the counts. Without this, a
    // refresh inserts a second "view" row while the "completion" count stays
    // fixed, which halves the watched percentage (1/1 → 1/2). We dedupe both
    // views and completions per (token, visitor, youtube_id) so the ratio
    // stays stable. Buy-click and learn-more events are never deduped — a
    // visitor can click those multiple times and each is a real signal.
    const visitorId = data.visitorId?.trim() || null;
    if (
      visitorId &&
      (data.eventType === "view" || data.eventType === "completion")
    ) {
      let query = admin
        .from("share_page_events")
        .select("id")
        .eq("user_id", userId)
        .eq("share_token", data.token)
        .eq("event_type", data.eventType)
        .eq("visitor_id", visitorId);
      if (data.youtubeId) {
        query = query.eq("youtube_id", data.youtubeId);
      } else {
        query = query.is("youtube_id", null);
      }
      const { data: existing } = await query.maybeSingle();
      if (existing) return; // this visitor already recorded this event
    }

    await admin.from("share_page_events").insert({
      user_id: userId,
      page_type: data.pageType,
      share_token: data.token,
      event_type: data.eventType,
      youtube_id: data.youtubeId ?? null,
      visitor_id: visitorId,
      watch_pct: data.watchPct ?? null,
    });
  });
