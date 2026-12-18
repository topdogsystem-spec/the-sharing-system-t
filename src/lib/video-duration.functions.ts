import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchVideoDurationSeconds } from "./video-duration.server";

/**
 * Fallback length lookup for a video that isn't in the static
 * VIDEO_DURATIONS map (i.e. one just added to the library). Returns
 * `{ seconds: null }` when YouTube can't be read.
 */
export const getVideoDuration = createServerFn({ method: "GET" })
  .validator((data) =>
    z.object({ youtubeId: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data }) => {
    return { seconds: await fetchVideoDurationSeconds(data.youtubeId) };
  });
