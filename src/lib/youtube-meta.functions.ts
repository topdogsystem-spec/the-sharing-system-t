import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchYouTubeVideoMeta } from "./youtube-meta.server";

export const getYouTubeVideoMeta = createServerFn({ method: "GET" })
  .validator((data) => z.object({ youtubeId: z.string().min(1) }).parse(data))
  .handler(async ({ data }) => {
    return fetchYouTubeVideoMeta(data.youtubeId);
  });

// Batch fetch real YouTube titles for up to 4 videos (the bundle page max).
// Returns one entry per input id, preserving order, so the bundle carousel can
// show the actual YouTube title under each video instead of the descriptive
// library name.
export const getYouTubeVideoMetas = createServerFn({ method: "GET" })
  .validator((data) =>
    z
      .object({ youtubeIds: z.array(z.string().min(1).max(64)).min(1).max(4) })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return Promise.all(
      data.youtubeIds.map(async (id) => {
        const meta = await fetchYouTubeVideoMeta(id);
        return { youtubeId: id, ...meta };
      }),
    );
  });
