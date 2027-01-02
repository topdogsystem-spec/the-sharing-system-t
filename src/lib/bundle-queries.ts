// Query options shared by the /b/<token> share page: the bundle itself, the
// YouTube titles for its videos, and the blog articles carried by its
// `blog:<slug>` page ids. Kept out of the route file so the route stays small.

import { notFound } from "@tanstack/react-router";
import { queryOptions } from "@tanstack/react-query";
import { resolveShareBundle } from "@/lib/share-bundles.functions";
import { getYouTubeVideoMetas } from "@/lib/youtube-meta.functions";
import { getBlogPostsBySlugs } from "@/lib/blog.functions";
import type { BlogPost } from "@/lib/blog-types";

export type BundleData = {
  affiliateId: string | null;
  videoIds: string[];
  /** Pages from the Pages library (the calculator + blog articles) in this bundle. */
  pageIds: string[];
  title: string | null;
};

export type VideoMeta = {
  youtubeId: string;
  title: string | null;
  authorName: string | null;
};

export const bundleOptions = (token: string) =>
  queryOptions<BundleData>({
    queryKey: ["share-bundle", token],
    queryFn: async () => {
      const result = await resolveShareBundle({ data: { token } });
      if (!result) throw notFound();
      return result;
    },
  });

export const bundleMetasOptions = (videoIds: string[]) =>
  queryOptions<VideoMeta[]>({
    queryKey: ["youtube-metas", videoIds.join(",")],
    queryFn: async () => {
      try {
        return await getYouTubeVideoMetas({ data: { youtubeIds: videoIds } });
      } catch {
        return videoIds.map((youtubeId) => ({
          youtubeId,
          title: null,
          authorName: null,
        }));
      }
    },
  });

/** The blog articles carried by a bundle's `blog:<slug>` page ids. */
export const blogPostsOptions = (slugs: string[], token: string) =>
  queryOptions<BlogPost[]>({
    queryKey: ["bundle-blog-posts", token, slugs.join(",")],
    queryFn: async () => {
      if (!slugs.length) return [];
      try {
        return await getBlogPostsBySlugs({ data: { slugs, token } });
      } catch {
        return [];
      }
    },
  });
