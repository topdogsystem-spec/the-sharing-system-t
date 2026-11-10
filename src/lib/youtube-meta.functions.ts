import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchYouTubeVideoMeta } from "./youtube-meta.server";

export const getYouTubeVideoMeta = createServerFn({ method: "GET" })
  .validator((data) => z.object({ youtubeId: z.string().min(1) }).parse(data))
  .handler(async ({ data }) => {
    return fetchYouTubeVideoMeta(data.youtubeId);
  });
