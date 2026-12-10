// Public server function: resolve a YouTube id to its current library video.
// Returns the same id when the video has not been replaced.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { resolveVideoAliasMap } from "./video-aliases.server";

export const resolveVideoAlias = createServerFn({ method: "GET" })
  .validator((data) =>
    z.object({ youtubeId: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data }) => {
    const map = await resolveVideoAliasMap([data.youtubeId]);
    return { youtubeId: map[data.youtubeId] ?? data.youtubeId };
  });
