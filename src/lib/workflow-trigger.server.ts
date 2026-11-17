// Server-only helper for firing the "all videos watched" workflow trigger.
//
// When a member has watched every distinct video in the library (and checked
// every Watched box), we fire an event to the connected form-tracking
// endpoint so a workflow can be started. The event fires once per member
// (idempotent — a row in workflow_triggers records that it has fired).

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getAllDistinctVideoIds } from "@/components/videoCategories";

// Connected form-tracking integration values (from the Cloud integration).
const TRACKING_ENDPOINT =
  "https://backend.leadconnectorhq.com/external-tracking/events";
const TRACKING_ID = "tk_342b82e676c44b8587fcd8b787130bb0";
const LOCATION_ID = "t98o5EUsVoAcuQFdUFRq";

export const ALL_WATCHED_TRIGGER = "all_videos_watched";

// Has the signed-in member watched every distinct video in the library?
export async function hasUserWatchedAllVideos(
  userId: string,
): Promise<boolean> {
  const allIds = new Set(getAllDistinctVideoIds());
  if (allIds.size === 0) return false;
  const { data: rows } = await supabaseAdmin
    .from("watched_videos")
    .select("video_id")
    .eq("user_id", userId);
  const watched = new Set(
    (rows ?? []).map((r) => (r as { video_id: string }).video_id),
  );
  return Array.from(allIds).every((id) => watched.has(id));
}

// Fire the all-videos-watched workflow event for a member. Idempotent: only
// fires once per member (the first time they complete the whole library).
// Returns whether the event was fired this call and why if not.
export async function fireAllVideosWatchedWorkflow(
  userId: string,
): Promise<{ fired: boolean; reason?: string }> {
  const admin = supabaseAdmin;

  // Idempotency: skip if we've already fired this trigger for this member.
  const { data: existing } = await admin
    .from("workflow_triggers")
    .select("id")
    .eq("user_id", userId)
    .eq("trigger_type", ALL_WATCHED_TRIGGER)
    .maybeSingle();
  if (existing) return { fired: false, reason: "already_fired" };

  // Verify the member has actually watched every distinct video.
  const allWatched = await hasUserWatchedAllVideos(userId);
  if (!allWatched) return { fired: false, reason: "not_all_watched" };

  // Resolve the member's email so the workflow can match the contact.
  let email = "";
  try {
    const { data } = await admin.auth.admin.getUserById(userId);
    email = data.user?.email ?? "";
  } catch {
    // fall through — event still fires without an email match
  }

  // Fire the event to the external tracking endpoint.
  try {
    await fetch(TRACKING_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locationId: LOCATION_ID,
        trackingId: TRACKING_ID,
        type: "event",
        eventType: ALL_WATCHED_TRIGGER,
        email,
        name: email,
        payload: {
          trigger: ALL_WATCHED_TRIGGER,
          email,
          userId,
          completedAt: new Date().toISOString(),
        },
      }),
    });
  } catch {
    // Network / endpoint failure — don't record the trigger so it retries.
    return { fired: false, reason: "request_failed" };
  }

  // Record the trigger so we don't fire it again for this member.
  const { error } = await admin
    .from("workflow_triggers")
    .insert({ user_id: userId, trigger_type: ALL_WATCHED_TRIGGER });
  if (error && error.code !== "23505") {
    return { fired: false, reason: error.message };
  }

  return { fired: true };
}
