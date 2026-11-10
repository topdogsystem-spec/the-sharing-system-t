/**
 * Per-video page configuration for the public `/v/<youtubeId>` pages.
 *
 * Each video page is designed individually, but the shared pieces — the
 * video player, the Buy Now button (with affiliate credit), and the
 * optional carousel of product images and accordion sections — are driven
 * by this config so adding a richly-designed page is just an entry here.
 *
 * Everything is optional: a video with no entry renders a clean page with
 * just the video player and the Buy Now button.
 */

export type AccordionSection = {
  /** Section heading shown on the collapsed accordion row. */
  title: string;
  /** Body content (plain text / simple HTML-free strings). */
  content: string;
};

export type VideoPageConfig = {
  /**
   * Product images to show in a swipeable carousel alongside (or instead
   * of) the video. Each is an absolute https URL. Omit for a video-only
   * page. The video is always the first slide.
   */
  productImages?: string[];
  /**
   * Accordion sections rendered below the Buy Now button — e.g. product
   * description, ingredients, feeding guidelines. Omit for none.
   */
  accordions?: AccordionSection[];
};

/**
 * Per-video page config, keyed by YouTube video id.
 * Add an entry here to enrich a video's public page with images and/or
 * accordion sections. Videos without an entry get the clean default
 * (video + Buy Now).
 */
export const VIDEO_PAGE_CONFIG: Record<string, VideoPageConfig> = {
  // Video #2 — Turkey Berry Treats (Grain-Free Treats)
  // Example with accordions; add real copy / image URLs as available.
  WcB4PTD4XJY: {
    accordions: [
      {
        title: "Product Description",
        content:
          "Grain-Free Turkey Berry Treats — a wholesome, limited-ingredient treat made with real turkey and antioxidant-rich berries.",
      },
      {
        title: "Ingredients",
        content:
          "Turkey, mixed tocopherols (natural preservative). Formulated without grain, corn, wheat, or soy.",
      },
    ],
  },
};

/**
 * Resolve the page config for a video. Returns an empty object (no images,
 * no accordions) when nothing is configured, so the page always renders.
 */
export function getVideoPageConfig(youtubeId: string): VideoPageConfig {
  return VIDEO_PAGE_CONFIG[youtubeId] ?? {};
}
