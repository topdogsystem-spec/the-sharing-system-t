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

    // Views are recorded on EVERY visit and refresh — we want the page-view
    // count to reflect revisits. Completions are deduped per visitor (via a
    // unique partial index on completions only) so the completion count stays
    // stable. The watched percentage on the dashboard is computed as
    // completions ÷ unique viewers (not ÷ total views), so a refresh adds to
    // the view count but cannot change the percentage. Buy-click and
    // learn-more are never deduped (multiple clicks are a real signal).
    // Completions: plain insert. The unique partial index
    // idx_share_events_completion_dedup rejects duplicates at the DB level
    // (the actual dedup mechanism). We intentionally do NOT use upsert +
    // onConflict here because PostgREST's onConflict cannot match a partial
    // index (one with a WHERE clause), so the upsert would silently fail to
    // dedup and either error or insert duplicates. A plain insert lets the
    // partial unique index enforce exactly-once-per-visitor completion.
    if (data.eventType === "completion") {
      try {
        await admin.from("share_page_events").insert(row);
      } catch {
        // Duplicate completion (same visitor+token+video) — the partial unique
        // index rejected it. That's the expected dedup; swallow the error.
      }
    } else {
      await admin.from("share_page_events").insert(row);
    }
  });
