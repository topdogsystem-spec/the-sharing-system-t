import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  ShoppingBag,
  ExternalLink,
  Info,
  BookOpen,
  Calculator,
  Loader2,
} from "lucide-react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";

import { resolveShareBundle } from "@/lib/share-bundles.functions";
import { getYouTubeVideoMetas } from "@/lib/youtube-meta.functions";
import { getBlogPostsBySlugs } from "@/lib/blog.functions";
import { blogSlugFromPageId, type BlogPost } from "@/lib/blog-types";
import { findVideoItem, findVideoName } from "@/components/videoCategories";
import { buildBuyNowUrl } from "@/lib/productLinks";
import { videoPageLinksQueryOptions } from "@/lib/video-page-links";
import { findLibraryPage } from "@/lib/library-pages";
import { BundleBlogBlock } from "@/components/BundleBlogBlock";
import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
  type CarouselApi,
} from "@/components/ui/carousel";
import { useYouTubeCompletion } from "@/hooks/useYouTubeIframe";
import { useShareTracking } from "@/lib/share-tracking";
import { useServerFn } from "@tanstack/react-start";
import { getVideoTestimonialsBulk } from "@/lib/video-testimonials.functions";
import { TestimonialList } from "@/components/TestimonialsDialog";
import type { VideoTestimonial } from "@/lib/video-testimonials.functions";
import { BundleCalculatorBlock } from "@/components/BundleCalculatorBlock";
import { DogFoodAdvisorCalculator } from "@/components/DogFoodAdvisorCalculator";
import { SystemCarousel } from "@/components/SystemCarousel";
import { useSheetData } from "@/hooks/useSheetData";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import {
  NUTRITIONAL_SYSTEMS,
  getSystemByGroup,
} from "@/lib/nutritional-systems";

type BundleData = {
  affiliateId: string | null;
  videoIds: string[];
  /** Pages from the Pages library (the calculator + blog articles) in this bundle. */
  pageIds: string[];
  title: string | null;
};

/** The blog articles carried by a bundle's `blog:<slug>` page ids. */
const blogPostsOptions = (slugs: string[]) =>
  queryOptions<BlogPost[]>({
    queryKey: ["bundle-blog-posts", slugs.join(",")],
    queryFn: async () => {
      if (!slugs.length) return [];
      try {
        return await getBlogPostsBySlugs({ data: { slugs } });
      } catch {
        return [];
      }
    },
  });

/** One slide of a bundle: a video from the video library or a shareable page. */
type BundleItem = { kind: "video"; id: string } | { kind: "page"; id: string };
type VideoMeta = {
  youtubeId: string;
  title: string | null;
  authorName: string | null;
};

const bundleOptions = (token: string) =>
  queryOptions<BundleData>({
    queryKey: ["share-bundle", token],
    queryFn: async () => {
      const result = await resolveShareBundle({ data: { token } });
      if (!result) throw notFound();
      return result;
    },
  });

const bundleMetasOptions = (videoIds: string[]) =>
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

export const Route = createFileRoute("/b/$token")({
  head: ({ loaderData }) => {
    const data = loaderData as
      | (BundleData & { blogImageUrl?: string | null })
      | undefined;
    const firstId = data?.videoIds?.[0];
    const image = firstId
      ? `https://img.youtube.com/vi/${firstId}/hqdefault.jpg`
      : (data?.blogImageUrl ?? undefined);
    const title = data?.title?.trim() || "The Sharing System";
    const description = "Watch and learn about Life's Abundance.";
    const meta: Array<Record<string, string>> = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    if (image) {
      meta.push({ property: "og:image", content: image });
      meta.push({ name: "twitter:image", content: image });
    }
    return { meta };
  },
  loader: async ({ params, context }) => {
    const data = await context.queryClient.ensureQueryData(
      bundleOptions(params.token),
    );
    if (data?.videoIds?.length) {
      await context.queryClient.ensureQueryData(
        bundleMetasOptions(data.videoIds),
      );
    }
    await context.queryClient.ensureQueryData(videoPageLinksQueryOptions);
    return data;
  },
  component: BundlePage,
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <div>
        <h1 className="font-heading text-2xl font-bold text-primary mb-2">
          Link not found
        </h1>
        <p className="text-muted-foreground">
          This share link is invalid or has expired.
        </p>
      </div>
    </div>
  ),
  errorComponent: () => (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <p className="text-muted-foreground">Could not load this page.</p>
    </div>
  ),
});

// A single video block: title above, the video inline below, and the action
// buttons under the video — matching the single-video share page (/v/$id).
// The inline iframe mounts for the active carousel slide AND for slides
// recently swiped away (a 3s grace period), so a bundle with many videos
// doesn't load every player at once while still catching a completion that
// fires just after the user swipes to the next slide. Inactive slides show
// a static thumbnail. The active video's iframe is always present with
// autoplay=0 and the completion hook attaches unconditionally — which is the
// configuration that reliably fires the YouTube ENDED event.
function BundleVideoBlock({
  youtubeId,
  displayTitle,
  buyNowUrl,
  isActive,
  onComplete,
  onBuyClick,
  onLearnMore,
  testimonials,
}: {
  youtubeId: string;
  displayTitle: string;
  buyNowUrl: string;
  isActive: boolean;
  onComplete: (watchPct: number) => void;
  onBuyClick: () => void;
  onLearnMore: () => void;
  testimonials: VideoTestimonial[];
}) {
  const item = findVideoItem(youtubeId);
  const isLandscape = item?.isLandscape ?? false;
  const aspectClass = isLandscape ? "aspect-video" : "aspect-[9/16]";

  // Track completion (watched to the end) via the YouTube IFrame API. Gated
  // on isActive so only the mounted (active) slide's player is tracked —
  // identical to the single-video share page, which reliably fires ENDED.
  // The hook reports the fraction actually watched (0..1); we forward it.
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const { play, pause } = useYouTubeCompletion(
    iframeRef,
    youtubeId,
    (watchPct) => {
      if (watchPct >= 1) setIsPlaying(false);
      onComplete(watchPct);
    },
    isActive,
    () => setIsPlaying(true),
  );

  const togglePlayPause = () => {
    if (isPlaying) {
      pause();
      setIsPlaying(false);
    } else {
      play();
      setIsPlaying(true);
    }
  };

  // Reset the play state when this slide becomes active again (the
  // user swiped away and came back). The iframe re-mounts as a fresh
  // element so the video restarts.
  useEffect(() => {
    if (isActive) setIsPlaying(false);
  }, [isActive]);

  // Wrap the title, video, and buttons in a single width-constrained,
  // centered container so all three share the same width on every screen.
  // On mobile the video fills the carousel slide (peeking the next video);
  // on desktop portrait videos are capped by viewport height so the buttons
  // stay visible.
  const wrapperClass = isLandscape
    ? "w-full"
    : "mx-auto w-full md:max-w-[min(100%,calc((100dvh-200px)*9/16))]";

  return (
    <div className={wrapperClass}>
      <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-lg">
        <div className={`${aspectClass} w-full`}>
          {isActive ? (
            <>
              <iframe
                ref={iframeRef}
                className="absolute inset-0 h-full w-full"
                src={`https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=0&playsinline=1&modestbranding=1&enablejsapi=1`}
                title={displayTitle}
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
              {/* Swipe-capture overlay. A YouTube iframe is a separate
                  browsing context that captures all touch events inside
                  its own document. Without this layer on top, touches on
                  the video never reach the carousel's drag handler and
                  swiping stops working once a video starts playing.
                  This transparent div sits ABOVE the iframe so touches
                  land on it (enabling carousel swipes) instead of being
                  swallowed by the iframe. On mobile it captures touches;
                  on desktop it's pointer-events-none so the iframe
                  controls work and the arrows handle navigation. A
                  centered play button starts the video; after playback
                  begins the div stays as an invisible swipe-capture
                  layer so the user can still swipe between videos. */}
              {/* Swipe-capture + tap-to-toggle overlay. A YouTube iframe is a
                  separate browsing context that swallows all touch events,
                  which breaks the carousel swipe. This transparent div sits
                  ABOVE the iframe with pointer-events-auto on mobile so
                  touches land on it (enabling carousel swipes) instead of
                  being swallowed by the iframe. On desktop it's
                  pointer-events-none so the iframe's native controls work.
                  The centered button toggles play/pause via the YT API so
                  the user can both swipe between videos AND control playback
                  without needing to reach YouTube's native controls (which
                  are blocked by this overlay on mobile). A swipe starting on
                  the button still bubbles to the carousel — embla's drag
                  threshold distinguishes tap (toggle) from drag (navigate). */}
              <div className="absolute inset-0 z-10 pointer-events-auto md:pointer-events-none">
                <button
                  type="button"
                  aria-label={
                    isPlaying ? `Pause ${displayTitle}` : `Play ${displayTitle}`
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlayPause();
                  }}
                  className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white shadow-lg ring-1 ring-white/20 transition-colors hover:bg-black/70 md:pointer-events-auto"
                >
                  {isPlaying ? (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-7 w-7 fill-current"
                      aria-hidden="true"
                    >
                      <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      className="ml-1 h-8 w-8 fill-current"
                      aria-hidden="true"
                    >
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </>
          ) : (
            <img
              src={`https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`}
              alt={displayTitle}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {/* Learn More — same destination as Shop Now. First on mobile, left on desktop. */}
        <Button
          asChild
          size="lg"
          variant="outline"
          className="h-14 w-full border-primary/60 bg-primary/10 font-semibold text-base text-primary hover:bg-primary/20"
        >
          <a
            href={buyNowUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Learn more about ${displayTitle} on Life's Abundance`}
            onClick={onLearnMore}
          >
            <BookOpen className="mr-2 h-5 w-5" />
            Learn More
            <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
          </a>
        </Button>
        {/* Shop Now (was Buy Now) */}
        <Button
          asChild
          size="lg"
          className="h-14 w-full font-semibold text-base"
        >
          <a
            href={buyNowUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Shop ${displayTitle} on Life's Abundance`}
            onClick={onBuyClick}
          >
            <ShoppingBag className="mr-2 h-5 w-5" />
            Shop Now
            <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
          </a>
        </Button>
      </div>
      {/* Admin-curated testimonials for this video */}
      <TestimonialList testimonials={testimonials} />

      {/* See More Reviews — same destination as Learn More */}
      <div className="pt-1 text-center">
        <a
          href={buyNowUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          onClick={onLearnMore}
        >
          See More Reviews
          <ExternalLink className="h-3.5 w-3.5 opacity-80" />
        </a>
      </div>
    </div>
  );
}

// A page block: a shareable page (the Dog Food Advisor Calculator today) that
// rides in the same bundle as the videos. It leads with the page's subject
// glyph instead of a video frame, then opens the page itself — carrying the
// bundle token so the visit stays attributed to the sharing rep.
function BundlePageBlock({
  pageId,
  token,
  isActive,
  onView,
}: {
  pageId: string;
  token: string;
  isActive: boolean;
  onView: () => void;
}) {
  const page = findLibraryPage(pageId);

  // Count the page as viewed once its slide is reached, the same way a video
  // slide records a view when the visitor scrolls to it.
  useEffect(() => {
    if (isActive) onView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  if (!page) return null;
  const href = `${page.href}?t=${encodeURIComponent(token)}`;

  return (
    <div className="mx-auto w-full">
      <div className="relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-2xl bg-primary/10 shadow-lg">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Calculator className="h-8 w-8" />
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        <h2 className="text-center font-heading text-xl font-bold text-primary">
          {page.title}
        </h2>
        <p className="text-center text-sm text-muted-foreground">
          {page.tagline}
        </p>
        <Button
          asChild
          size="lg"
          className="h-14 w-full font-semibold text-base"
        >
          <a href={href} onClick={onView}>
            {page.openLabel}
            <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
          </a>
        </Button>
      </div>
    </div>
  );
}

function BundlePage() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery(bundleOptions(token));
  const affiliateId = data.affiliateId;
  const videoIds = data.videoIds;
  const pageIds = data.pageIds ?? [];
  const { data: metas } = useSuspenseQuery(bundleMetasOptions(videoIds));
  // One slide per item, videos first then pages, in the order they were
  // bundled. A bundle can hold either kind on its own or any mix of the two.
  const items: BundleItem[] = [
    ...videoIds.map((id) => ({ kind: "video" as const, id })),
    ...pageIds.map((id) => ({ kind: "page" as const, id })),
  ];
  // A bundle with a single item (the calculator shared on its own) has nothing
  // to swipe to, so it is locked in place: no drag, no peek of a next slide,
  // and no dots.
  const isSingleItem = items.length === 1;
  // Product links edited on the Super Admin page (primed by the loader).
  const { data: linkOverrides } = useSuspenseQuery(videoPageLinksQueryOptions);
  const { trackView, trackBuyClick, trackCompletion, trackLearnMore } =
    useShareTracking();
  const fetchTestimonials = useServerFn(getVideoTestimonialsBulk);
  const [testimonialsByVideo, setTestimonialsByVideo] = useState<
    Record<string, VideoTestimonial[]>
  >({});

  // Track which videos have been viewed during this page visit so each video
  // only registers one view (not one per scroll back-and-forth). A view now
  // fires when the visitor scrolls to each video, not once on page load — so
  // each video in the bundle gets its own distinct view count.
  const viewedRef = useRef(new Set<string>());
  const [carouselApi, setCarouselApi] = useState<CarouselApi | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  // Height of the slide currently showing. Slides differ a lot in height (a
  // portrait video is far taller than the calculator card), so a container
  // sized by the tallest slide strands the shorter slide's content at the top
  // of a tall empty box, with the dots far below it — and tapping a dot then
  // scrolls that content out of view. Fitting the container to the active
  // slide keeps the content and the dots together.
  const [trackHeight, setTrackHeight] = useState<number | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  // Keep recently-swiped slides' iframes mounted briefly so a video
  // completion that fires mid-transition (just after swiping away) still
  // records. Without this, the active slide's iframe unmounts the instant
  // the user swipes, and the ENDED event is lost.
  const [recentlyActive, setRecentlyActive] = useState<Set<number>>(
    () => new Set(),
  );
  const activeIndexRef = useRef(0);

  const trackItemView = (item: BundleItem) => {
    const key = `${item.kind}:${item.id}`;
    if (viewedRef.current.has(key)) return;
    viewedRef.current.add(key);
    // A page has no YouTube id — the event still counts as a view of the
    // shared page, which is what the contact manager reports.
    trackView({
      token,
      pageType: "bundle",
      youtubeId: item.kind === "video" ? item.id : undefined,
    });
  };

  // Record a view for the first (visible) item on mount. Fire-and-forget.
  useEffect(() => {
    if (items[0]) trackItemView(items[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Load the admin-curated testimonials for every video in the bundle.
  useEffect(() => {
    if (!videoIds.length) return;
    let active = true;
    fetchTestimonials({ data: { youtubeIds: videoIds } })
      .then((map) => {
        if (active) setTestimonialsByVideo(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, videoIds.join(",")]);

  // Record a view for each subsequent video as the visitor scrolls to it,
  // and track the active slide so only that video's inline player mounts.
  useEffect(() => {
    if (!carouselApi) return;
    const onSelect = () => {
      const idx = carouselApi.selectedScrollSnap();
      const prev = activeIndexRef.current;
      activeIndexRef.current = idx;
      setActiveIndex(idx);
      if (prev !== idx) {
        // Keep the previous slide's iframe alive briefly so a completion
        // that fires mid-transition still records.
        setRecentlyActive((s) => new Set(s).add(prev));
        window.setTimeout(() => {
          setRecentlyActive((s) => {
            const next = new Set(s);
            next.delete(prev);
            return next;
          });
        }, 3000);
      }
      const item = items[idx];
      if (item) trackItemView(item);
    };
    // Sync the initial active index once the API is ready.
    activeIndexRef.current = carouselApi.selectedScrollSnap();
    setActiveIndex(carouselApi.selectedScrollSnap());
    carouselApi.on("select", onSelect);
    return () => {
      carouselApi.off("select", onSelect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carouselApi, videoIds]);

  // Measure the active slide so the carousel is exactly as tall as what is
  // showing. Re-measured when a slide's own content grows (a testimonial list
  // arriving late) and on resize.
  useEffect(() => {
    if (!carouselApi) return;
    const measure = () => {
      const node = carouselApi.slideNodes()[activeIndex];
      if (node) setTrackHeight(node.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    carouselApi.slideNodes().forEach((node) => observer.observe(node));
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [carouselApi, activeIndex]);

  // If the visitor was scrolled down inside a tall slide, bring the new
  // slide's top back into view instead of leaving it above the fold.
  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    if (el.getBoundingClientRect().top < 0) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeIndex]);

  const titleFor = (youtubeId: string) => {
    const meta = metas.find((m) => m.youtubeId === youtubeId);
    const libName = findVideoName(youtubeId);
    return meta?.title ?? (libName !== youtubeId ? libName : "Video");
  };

  return (
    <div className="min-h-screen bg-background font-sans">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, color-mix(in oklab, var(--primary) 18%, transparent), transparent 70%)",
        }}
      />
      {/* Same width as the calculator page (max-w-4xl) so the calculator slide
          renders at its full original width inside the bundle. */}
      <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
        <Carousel
          ref={carouselRef}
          opts={{ align: "start", watchDrag: !isSingleItem }}
          setApi={setCarouselApi}
          className="w-full"
        >
          <CarouselContent
            className="items-start"
            style={
              trackHeight
                ? { height: trackHeight, transition: "height 300ms ease" }
                : undefined
            }
          >
            {items.map((item, index) => {
              const isActive =
                index === activeIndex || recentlyActive.has(index);
              return (
                <CarouselItem
                  key={`${item.kind}-${item.id}`}
                  className={
                    isSingleItem ? "basis-full" : "basis-[92%] md:basis-full"
                  }
                >
                  {item.kind === "video" ? (
                    <BundleVideoBlock
                      youtubeId={item.id}
                      displayTitle={titleFor(item.id)}
                      buyNowUrl={buildBuyNowUrl(
                        item.id,
                        affiliateId,
                        linkOverrides,
                      )}
                      isActive={isActive}
                      onComplete={(watchPct) =>
                        trackCompletion({
                          token,
                          pageType: "bundle",
                          youtubeId: item.id,
                          watchPct,
                        })
                      }
                      onBuyClick={() =>
                        trackBuyClick({
                          token,
                          pageType: "bundle",
                          youtubeId: item.id,
                        })
                      }
                      onLearnMore={() =>
                        trackLearnMore({
                          token,
                          pageType: "bundle",
                          youtubeId: item.id,
                        })
                      }
                      testimonials={testimonialsByVideo[item.id] ?? []}
                    />
                  ) : item.id === "calculator" ? (
                    <BundleCalculatorBlock
                      token={token}
                      affiliateId={affiliateId}
                      isActive={isActive}
                      onView={() => trackItemView(item)}
                    />
                  ) : (
                    <BundlePageBlock
                      pageId={item.id}
                      token={token}
                      isActive={isActive}
                      onView={() => trackItemView(item)}
                    />
                  )}
                </CarouselItem>
              );
            })}
          </CarouselContent>
          {/* Arrows and dots only make sense when there is somewhere to scroll
              to. A bundle holding a single page (the calculator shared on its
              own) has one slide, so both are left out entirely. */}
          {!isSingleItem && (
            <>
              <div className="hidden md:block">
                <CarouselPrevious variant="default" />
                <CarouselNext variant="default" />
              </div>
              <CarouselDots />
            </>
          )}
        </Carousel>

        {!affiliateId && (
          <div className="mt-6 flex items-start gap-2 rounded-lg border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>This link is not yet tied to a representative.</span>
          </div>
        )}
      </div>
    </div>
  );
}
