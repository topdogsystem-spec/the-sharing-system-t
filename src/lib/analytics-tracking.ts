// Fire-and-forget analytics event helpers. These write to the Cloud
// analytics tables (sign_in_events, video_views) using the signed-in
// member's browser client. RLS scopes inserts to the caller, so no
// server function is needed to record an event.

import { supabase } from "@/integrations/supabase/client";

// Record a sign-in event for the currently signed-in user. Called from
// the root auth-state listener on SIGNED_IN.
export const trackSignIn = async (userId: string) => {
  if (!userId) return;
  await supabase.from("sign_in_events").insert({ user_id: userId });
};

// Record a video view (play) for the currently signed-in user. Called
// from the video card when a member opens a video.
export const trackVideoView = async (params: {
  userId: string;
  youtubeId: string;
  videoName?: string;
  categoryBadge?: string;
}) => {
  if (!params.userId || !params.youtubeId) return;
  await supabase.from("video_views").insert({
    user_id: params.userId,
    youtube_id: params.youtubeId,
    video_name: params.videoName ?? null,
    category_badge: params.categoryBadge ?? null,
  });
};

// Record a Copy Link button click for the currently signed-in user. Called
// from the video card when a member copies a video link.
export const trackCopyLinkClick = async (params: {
  userId: string;
  youtubeId: string;
  videoName?: string;
  categoryBadge?: string;
}) => {
  if (!params.userId || !params.youtubeId) return;
  await supabase.from("copy_link_clicks").insert({
    user_id: params.userId,
    youtube_id: params.youtubeId,
    video_name: params.videoName ?? null,
    category_badge: params.categoryBadge ?? null,
  });
};

// Record a video completion for the currently signed-in user. Called from
// the video card via the YouTube IFrame API on ENDED (full watch, pct 1.0)
// and on pause/unmount (partial watch). Upserts per user + video, keeping
// the HIGHEST watch percentage reached — so pausing, resuming, and
// re-watching never inflate the count. One row per member per video means
// the admin dashboard's completion counts reflect "members who watched
// this video" (and how far), not the number of playback sessions.
export const trackVideoCompletion = async (params: {
  userId: string;
  youtubeId: string;
  videoName?: string;
  categoryBadge?: string;
  watchPct?: number;
}) => {
  if (!params.userId || !params.youtubeId) return;
  const incoming = params.watchPct ?? 1.0;

  // Look for this member's existing row for this video.
  const { data: existing } = await supabase
    .from("video_completions")
    .select("id, watch_pct")
    .eq("user_id", params.userId)
    .eq("youtube_id", params.youtubeId)
    .maybeSingle();

  if (existing) {
    const currentPct = Number(existing.watch_pct ?? 0);
    const maxPct = Math.max(currentPct, incoming);
    // Only write when the member reached deeper into the video than before.
    if (maxPct > currentPct) {
      await supabase
        .from("video_completions")
        .update({
          watch_pct: maxPct,
          video_name: params.videoName ?? null,
          category_badge: params.categoryBadge ?? null,
          occurred_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
    }
    return;
  }

  // First watch of this video by this member — insert the row.
  await supabase.from("video_completions").insert({
    user_id: params.userId,
    youtube_id: params.youtubeId,
    video_name: params.videoName ?? null,
    category_badge: params.categoryBadge ?? null,
    watch_pct: incoming,
  });
};
