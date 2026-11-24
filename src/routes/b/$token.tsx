import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ShoppingBag, ExternalLink, Info, Play, BookOpen } from "lucide-react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";

import { resolveShareBundle } from "@/lib/share-bundles.functions";
import { getYouTubeVideoMetas } from "@/lib/youtube-meta.functions";
import { findVideoItem, findVideoName } from "@/components/videoCategories";
import { buildBuyNowUrl } from "@/lib/productLinks";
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

type BundleData = {
  affiliateId: string | null;
  videoIds: string[];
  title: string | null;
};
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
    const data = loaderData as BundleData | undefined;
    const firstId = data?.videoIds?.[0];
    const image = firstId
      ? `https://img.youtube.com/vi/${firstId}/hqdefault.jpg`
      : undefined;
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

// A single video block: title above, the video inline below, and Buy Now
// under the video — matching the single-video share page. The inline iframe
// only mounts for the active carousel slide (isActive), so a bundle with
// many videos doesn't load every player at once; inactive slides show a
// thumbnail with a play hint instead. This keeps scrolling smooth while
// still playing the video right on the page like the /v page does.
function BundleVideoBlock({
  youtubeId,
  displayTitle,
  buyNowUrl,
  isActive,
  onComplete,
  onBuyClick,
  onView,
  onLearnMore,
}: {
  youtubeId: string;
  displayTitle: string;
  buyNowUrl: string;
  isActive: boolean;
  onComplete: () => void;
  onBuyClick: () => void;
  onView: () => void;
  onLearnMore: () => void;
}) {
  const item = findVideoItem(youtubeId);
  const isLandscape = item?.isLandscape ?? false;
  const aspectClass = isLandscape ? "aspect-video" : "aspect-[9/16]";
  const [userStarted, setUserStarted] = useState(false);

  // Track completion (watched to the end) via the YouTube IFrame API. Only
  // attaches while the inline player is mounted (active slide + user has
  // tapped play). Best-effort: a failed track never blocks the video.
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  useYouTubeCompletion(
    iframeRef,
    youtubeId,
    onComplete,
    isActive && userStarted,
    undefined,
    true, // autoPlay — start via the API instead of autoplay=1 in the src
  );

  // Wrap the title, video, and Buy Now button in a single width-constrained,
  // centered container so all three share the same width on every screen.
  // On mobile the video fills the carousel slide (peeking the next video);
  // on desktop portrait videos are capped by viewport height so the button
  // stays visible.
  const wrapperClass = isLandscape
    ? "w-full"
    : "mx-auto w-full md:max-w-[min(100%,calc((100dvh-200px)*9/16))]";

  const showInline = isActive && userStarted;

  return (
    <div className={wrapperClass}>
      <h2 className="mb-3 text-center font-heading text-lg font-bold text-primary">
        {displayTitle}
      </h2>
      <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-lg">
        <div className={`${aspectClass} w-full`}>
          {showInline ? (
            <iframe
              ref={iframeRef}
              className="absolute inset-0 h-full w-full"
              src={`https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=0&playsinline=1&modestbranding=1&enablejsapi=1`}
              title={displayTitle}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              aria-label={`Play ${displayTitle}`}
              className="absolute inset-0 h-full w-full cursor-pointer"
              onClick={() => {
                onView();
                setUserStarted(true);
              }}
            >
              <img
                src={`https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`}
                alt={displayTitle}
                className="absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white shadow-lg ring-1 ring-white/20 backdrop-blur-sm">
                  <Play className="ml-0.5 h-6 w-6 fill-current" />
                </span>
              </span>
            </button>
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
    </div>
  );
}

function BundlePage() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery(bundleOptions(token));
  const affiliateId = data.affiliateId;
  const videoIds = data.videoIds;
  const { data: metas } = useSuspenseQuery(bundleMetasOptions(videoIds));
  const { trackView, trackBuyClick, trackCompletion, trackLearnMore } =
    useShareTracking();

  // Track which videos have been viewed during this page visit so each video
  // only registers one view (not one per scroll back-and-forth). A view now
  // fires when the visitor scrolls to each video, not once on page load — so
  // each video in the bundle gets its own distinct view count.
  const viewedRef = useRef(new Set<string>());
  const [carouselApi, setCarouselApi] = useState<CarouselApi | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const trackVideoView = (youtubeId: string) => {
    if (viewedRef.current.has(youtubeId)) return;
    viewedRef.current.add(youtubeId);
    trackView({ token, pageType: "bundle", youtubeId });
  };

  // Record a view for the first (visible) video on mount. Fire-and-forget.
  useEffect(() => {
    if (videoIds[0]) trackVideoView(videoIds[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Record a view for each subsequent video as the visitor scrolls to it,
  // and track the active slide so only that video's inline player mounts.
  useEffect(() => {
    if (!carouselApi) return;
    const onSelect = () => {
      const idx = carouselApi.selectedScrollSnap();
      setActiveIndex(idx);
      const id = videoIds[idx];
      if (id) trackVideoView(id);
    };
    // Sync the initial active index once the API is ready.
    setActiveIndex(carouselApi.selectedScrollSnap());
    carouselApi.on("select", onSelect);
    return () => {
      carouselApi.off("select", onSelect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carouselApi, videoIds]);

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
      <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
        <Carousel
          opts={{ align: "start" }}
          setApi={setCarouselApi}
          className="w-full"
        >
          <CarouselContent>
            {videoIds.map((youtubeId, index) => (
              <CarouselItem
                key={youtubeId}
                className="basis-[92%] md:basis-full"
              >
                <BundleVideoBlock
                  youtubeId={youtubeId}
                  displayTitle={titleFor(youtubeId)}
                  buyNowUrl={buildBuyNowUrl(youtubeId, affiliateId)}
                  isActive={index === activeIndex}
                  onComplete={() =>
                    trackCompletion({ token, pageType: "bundle", youtubeId })
                  }
                  onBuyClick={() =>
                    trackBuyClick({ token, pageType: "bundle", youtubeId })
                  }
                  onView={() => trackVideoView(youtubeId)}
                  onLearnMore={() =>
                    trackLearnMore({ token, pageType: "bundle", youtubeId })
                  }
                />
              </CarouselItem>
            ))}
          </CarouselContent>
          <div className="hidden md:block">
            <CarouselPrevious variant="default" />
            <CarouselNext variant="default" />
          </div>
          <CarouselDots />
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
