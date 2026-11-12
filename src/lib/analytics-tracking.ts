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

// Record a video completion (watched to the end) for the currently signed-in
// user. Called from the video card via the YouTube IFrame API onStateChange
// ENDED event. watchPct is 1.0 for a fully watched video.
export const trackVideoCompletion = async (params: {
  userId: string;
  youtubeId: string;
  videoName?: string;
  categoryBadge?: string;
  watchPct?: number;
}) => {
  if (!params.userId || !params.youtubeId) return;
  await supabase.from("video_completions").insert({
    user_id: params.userId,
    youtube_id: params.youtubeId,
    video_name: params.videoName ?? null,
    category_badge: params.categoryBadge ?? null,
    watch_pct: params.watchPct ?? 1.0,
  });
};
