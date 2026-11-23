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

    const visitorId = data.visitorId?.trim() || null;

    const row = {
      user_id: userId,
      page_type: data.pageType,
      share_token: data.token,
      event_type: data.eventType,
      youtube_id: data.youtubeId ?? null,
      visitor_id: visitorId,
      watch_pct: data.watchPct ?? null,
    };

    // Dedupe view & completion events per (token, youtube_id, visitor) at the
    // DATABASE level using a unique partial index. The previous app-level
    // SELECT-then-INSERT had a race condition: two concurrent requests both
    // passed the "does it exist?" check and both inserted, inflating the view
    // count and halving the watched percentage on refresh. The unique index
    // makes the dedup atomic — the upsert's ON CONFLICT DO NOTHING ensures
    // only one row ever exists per visitor+token+video for these events.
    // Buy-click and learn-more are never deduped (multiple clicks are real).
    if (
      visitorId &&
      (data.eventType === "view" || data.eventType === "completion")
    ) {
      await admin.from("share_page_events").upsert(row, {
        onConflict: "share_token,event_type,youtube_id,visitor_id",
        ignoreDuplicates: true,
      });
    } else {
      await admin.from("share_page_events").insert(row);
    }
  });
