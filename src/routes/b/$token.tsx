import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { blogSlugFromPageId } from "@/lib/blog-types";
import { findVideoName } from "@/components/videoCategories";
import { buildBuyNowUrl } from "@/lib/productLinks";
import { videoPageLinksQueryOptions } from "@/lib/video-page-links";
import { BundleBlogBlock } from "@/components/BundleBlogBlock";
import { BundlePageBlock } from "@/components/BundlePageBlock";
import { BundleVideoBlock } from "@/components/BundleVideoBlock";
import { BundleCalculatorBlock } from "@/components/BundleCalculatorBlock";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
  type CarouselApi,
} from "@/components/ui/carousel";
import { useShareTracking } from "@/lib/share-tracking";
import { getVideoTestimonialsBulk } from "@/lib/video-testimonials.functions";
import type { VideoTestimonial } from "@/lib/video-testimonials.functions";
import {
  blogPostsOptions,
  bundleMetasOptions,
  bundleOptions,
  type BundleData,
} from "@/lib/bundle-queries";

/** One slide of a bundle: a video from the video library or a shareable page. */
type BundleItem = { kind: "video"; id: string } | { kind: "page"; id: string };

export const Route = createFileRoute("/b/$token")({
  head: ({ loaderData }) => {
    const data = loaderData as
      | (BundleData & {
          blogImageUrl?: string | null;
          blogTitle?: string | null;
        })
      | undefined;
    const firstId = data?.videoIds?.[0];
    const image = firstId
      ? `https://img.youtube.com/vi/${firstId}/hqdefault.jpg`
      : (data?.blogImageUrl ?? undefined);
    const title =
      data?.title?.trim() || data?.blogTitle?.trim() || "The Sharing System";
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
    // Blog articles in the bundle are fetched before the page renders so the
    // article is part of the first paint (and its cover can feed og:image).
    const blogSlugs = (data?.pageIds ?? [])
      .map(blogSlugFromPageId)
      .filter((slug): slug is string => Boolean(slug));
    const blogPosts = blogSlugs.length
      ? await context.queryClient.ensureQueryData(
          blogPostsOptions(blogSlugs, params.token),
        )
      : [];
    await context.queryClient.ensureQueryData(videoPageLinksQueryOptions);
    const blogPost =
      blogPosts.find((post) => post.headerImageUrl) ?? blogPosts[0] ?? null;
    return {
      ...data,
      blogImageUrl: blogPost?.headerImageUrl ?? null,
      blogTitle: blogPost?.title ?? null,
    };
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

function BundlePage() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery(bundleOptions(token));
  const affiliateId = data.affiliateId;
  const videoIds = data.videoIds;
  const pageIds = data.pageIds ?? [];
  // Blog articles carried by this bundle, keyed by slug so each `blog:<slug>`
  // slide renders the article itself.
  const blogSlugs = pageIds
    .map(blogSlugFromPageId)
    .filter((slug): slug is string => Boolean(slug));
  const { data: blogPosts } = useSuspenseQuery(
    blogPostsOptions(blogSlugs, token),
  );
  const blogBySlug = new Map(blogPosts.map((post) => [post.slug, post]));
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
              const blogSlug =
                item.kind === "page" ? blogSlugFromPageId(item.id) : null;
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
                  ) : blogSlug ? (
                    <BundleBlogBlock
                      post={blogBySlug.get(blogSlug) ?? null}
                      affiliateId={affiliateId}
                      isActive={isActive}
                      onView={() => trackItemView(item)}
                      onBuyClick={() =>
                        trackBuyClick({ token, pageType: "bundle" })
                      }
                      onLearnMore={() =>
                        trackLearnMore({ token, pageType: "bundle" })
                      }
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
