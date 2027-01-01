// Validation for a share bundle's contents: up to 4 items, videos and pages
// combined, and every page id must exist in the Pages library catalog.
//
// Kept in its own module so the server-function file stays a thin wrapper
// (module scope there holds only imports and server-function declarations).

import { z } from "zod";
import { MAX_BUNDLE_ITEMS, libraryPages } from "@/lib/library-pages";
import { isBlogPageId } from "@/lib/blog-types";
import { BUNDLE_MESSAGE_LIMIT } from "@/lib/bundle-message";

// The optional "Bundle Message" a rep writes for the prospect. Stored on the
// share link's `title` column; the footer's counter uses the same cap.
export const bundleMessageSchema = z.string().max(BUNDLE_MESSAGE_LIMIT);

export const bundleSelectionSchema = z
  .object({
    videoIds: z.array(z.string().min(1).max(64)).max(MAX_BUNDLE_ITEMS),
    // Pages from the Pages library (the calculator today, articles later).
    pageIds: z.array(z.string().min(1).max(64)).max(MAX_BUNDLE_ITEMS),
  })
  .refine(
    (v) => v.videoIds.length + v.pageIds.length >= 1,
    "A bundle needs at least one video or page.",
  )
  .refine(
    (v) => v.videoIds.length + v.pageIds.length <= MAX_BUNDLE_ITEMS,
    `A bundle holds at most ${MAX_BUNDLE_ITEMS} items.`,
  )
  .refine(
    (v) =>
      v.pageIds.every(
        (id) => libraryPages.some((p) => p.id === id) || isBlogPageId(id),
      ),
    "Unknown page.",
  );
