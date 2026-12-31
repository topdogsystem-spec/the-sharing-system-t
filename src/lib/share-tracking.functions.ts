// Public server function that records a view, Buy Now click, or video
// completion on a premium share page (/v/<id> or /b/<token>), attributed to
// the sharing rep through their opaque token. The token is resolved to the
// rep's user_id server-side via the admin client — the user_id never leaves
// the server, and the public page never sees it. No auth middleware: share
// pages are public, so the prospect viewing the page is not signed in.

import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";

import { deviceKindFromUserAgent } from "./device-kind";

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

    // For video completions on share pages, upsert per (share_token, youtube_id, visitor_id)
    // so we record the VISITOR'S MAXIMUM PROGRESS on that video, not creating duplicate
    // completion events for each pause.
    if (data.eventType === "completion") {
      const incomingPct = data.watchPct ?? 1.0;
      // Look for an existing completion row for this visitor & video
      let query = admin
        .from("share_page_events")
        .select("id, watch_pct")
        .eq("user_id", userId)
        .eq("share_token", data.token)
        .eq("event_type", "completion");

      if (data.youtubeId) {
        query = query.eq("youtube_id", data.youtubeId);
      }
      if (visitorId) {
        query = query.eq("visitor_id", visitorId);
      }

      const { data: existingRows } = await query;
      const existing = (
        existingRows as Array<{ id: string; watch_pct: number | null }> | null
      )?.[0];

      if (existing) {
        // Keep the HIGHEST watch percentage reached (e.g. 100% wins over 57%)
        const maxPct = Math.max(existing.watch_pct ?? 0, incomingPct);
        await admin
          .from("share_page_events")
          .update({
            watch_pct: maxPct,
            occurred_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
        return;
      }
    }

    // The device the prospect is reading on, read from the request itself so
    // the page cannot claim otherwise. A row written before device tracking
    // simply keeps a null here.
    const device = deviceKindFromUserAgent(getRequestHeader("user-agent"));

    const row = {
      user_id: userId,
      page_type: data.pageType,
      share_token: data.token,
      event_type: data.eventType,
      youtube_id: data.youtubeId ?? null,
      visitor_id: visitorId,
      watch_pct: data.watchPct ?? null,
      device,
    };

    await admin.from("share_page_events").insert(row);
  });
