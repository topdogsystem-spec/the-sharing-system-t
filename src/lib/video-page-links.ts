// Client-safe access to the editable per-video product links.
//
// The Super Admin page can change a video's product link at any time; the
// public video pages read the resulting overrides from here and fall back to
// the built-in defaults in productLinks.ts for anything not edited.

import { queryOptions } from "@tanstack/react-query";
import { getVideoPageLinks } from "./video-page-links.functions";

/** Overrides keyed by YouTube id. */
export type VideoPageLinkOverrides = Record<string, string>;

export const videoPageLinksQueryOptions = queryOptions<VideoPageLinkOverrides>({
  queryKey: ["video-page-links"],
  queryFn: () => getVideoPageLinks(),
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
});
