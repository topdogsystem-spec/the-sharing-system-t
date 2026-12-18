import { useQuery } from "@tanstack/react-query";
import {
  videoPageLinksQueryOptions,
  type VideoPageLinkOverrides,
} from "@/lib/video-page-links";

const EMPTY: VideoPageLinkOverrides = {};

/**
 * Product links edited on the Super Admin page, keyed by YouTube id.
 *
 * Every library card asks for this, but React Query dedupes by key so the whole
 * grid shares one request. Returns an empty map while loading (or on failure),
 * which simply means the built-in defaults in productLinks.ts decide.
 */
export function useVideoPageLinks(): VideoPageLinkOverrides {
  const { data } = useQuery(videoPageLinksQueryOptions);
  return data ?? EMPTY;
}
