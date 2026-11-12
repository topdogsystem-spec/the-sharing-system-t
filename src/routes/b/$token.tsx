import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ShoppingBag, ExternalLink, Info, Play, X } from "lucide-react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";

import { resolveShareBundle } from "@/lib/share-bundles.functions";
import { getYouTubeVideoMetas } from "@/lib/youtube-meta.functions";
import { findVideoItem, findVideoName } from "@/components/videoCategories";
import { buildBuyNowUrl } from "@/lib/productLinks";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
} from "@/components/ui/carousel";
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogTitle,
} from "@/components/ui/dialog";
import { useYouTubeCompletion } from "@/hooks/useYouTubeIframe";
import { useShareTracking } from "@/lib/share-tracking";

type BundleData = { affiliateId: string | null; videoIds: string[] };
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
    const title = "The Sharing System";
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

// A single video block: title above, video below, Buy Now under the video.
// On mobile the videos are stacked (no carousel) so the user scrolls down to
// the next one. Tapping the video opens a full-viewport player (Dialog) —
// the iframe never mounts inline, so page scrolling stays smooth.
function BundleVideoBlock({
  youtubeId,
  displayTitle,
  buyNowUrl,
  shareToken,
  onComplete,
  onBuyClick,
}: {
  youtubeId: string;
  displayTitle: string;
  buyNowUrl: string;
  shareToken: string;
  onComplete: () => void;
  onBuyClick: () => void;
}) {
  const item = findVideoItem(youtubeId);
  const isLandscape = item?.isLandscape ?? false;
  const aspectClass = isLandscape ? "aspect-video" : "aspect-[9/16]";
  const [showFullscreen, setShowFullscreen] = useState(false);

  // Track completion (watched to the end) via the YouTube IFrame API. Only
  // attaches while the fullscreen player is open — never interferes with
  // playback. Best-effort: a failed track never blocks the video.
  const fullscreenIframeRef = useRef<HTMLIFrameElement | null>(null);
  useYouTubeCompletion(
    fullscreenIframeRef,
    youtubeId,
    onComplete,
    showFullscreen,
  );

  return (
    <div className="space-y-4">
      <h2 className="font-heading text-lg font-bold text-primary">
        {displayTitle}
      </h2>
      <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-lg">
        <div className={`${aspectClass} w-full`}>
          <button
            type="button"
            aria-label={`Play ${displayTitle}`}
            className="absolute inset-0 h-full w-full cursor-pointer"
            onClick={() => setShowFullscreen(true)}
          >
            <img
              src={`https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`}
              alt={displayTitle}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/30">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white shadow-lg ring-1 ring-white/20 backdrop-blur-sm">
                <Play className="h-6 w-6 fill-current ml-0.5" />
              </span>
            </span>
          </button>
        </div>
      </div>
      <Button asChild size="lg" className="w-full font-semibold text-base">
        <a
          href={buyNowUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Buy ${displayTitle} on Life's Abundance`}
          onClick={onBuyClick}
        >
          <ShoppingBag className="mr-2 h-5 w-5" />
          Buy Now
          <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
        </a>
      </Button>

      {/* Full-viewport video player. Closes via the X button, Escape, or
          clicking outside. The iframe is unmounted on close so playback and
          audio stop immediately. */}
      <Dialog open={showFullscreen} onOpenChange={setShowFullscreen}>
        <DialogContent
          className="left-0 top-0 translate-x-0 translate-y-0 flex h-screen w-screen max-h-none max-w-none flex-col items-center justify-center gap-0 rounded-none border-0 bg-black p-4 sm:p-6"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">{displayTitle}</DialogTitle>
          <div
            className={`relative ${
              isLandscape
                ? "aspect-video w-full max-w-5xl"
                : "aspect-[9/16] w-full max-w-[calc(100dvh*9/16)] max-h-[100dvh]"
            }`}
          >
            <iframe
              key={youtubeId}
              ref={fullscreenIframeRef}
              className="absolute inset-0 h-full w-full overflow-hidden rounded-lg"
              src={`https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=1&playsinline=1&modestbranding=1&enablejsapi=1`}
              title={displayTitle}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
          <DialogClose
            className="absolute right-4 top-4 z-[60] flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-white/40"
            aria-label="Close video"
          >
            <X className="h-6 w-6" />
          </DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BundlePage() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery(bundleOptions(token));
  const affiliateId = data.affiliateId;
  const videoIds = data.videoIds;
  const { data: metas } = useSuspenseQuery(bundleMetasOptions(videoIds));
  const isMobile = useIsMobile();
  const { trackView, trackBuyClick, trackCompletion } = useShareTracking();

  // Record a page view attributed to the sharing rep on mount. Fire-and-forget.
  useEffect(() => {
    trackView({ token, pageType: "bundle", youtubeId: videoIds[0] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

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
        {isMobile ? (
          /* Mobile: videos stacked vertically — the user scrolls down to the
             next one. Each block has its title above and Buy Now below. */
          <div className="flex flex-col gap-10">
            {videoIds.map((youtubeId) => (
              <BundleVideoBlock
                key={youtubeId}
                youtubeId={youtubeId}
                displayTitle={titleFor(youtubeId)}
                buyNowUrl={buildBuyNowUrl(youtubeId, affiliateId)}
                shareToken={token}
                onComplete={() =>
                  trackCompletion({ token, pageType: "bundle", youtubeId })
                }
                onBuyClick={() =>
                  trackBuyClick({ token, pageType: "bundle", youtubeId })
                }
              />
            ))}
          </div>
        ) : (
          /* Desktop: keep the carousel with side arrows. */
          <Carousel opts={{ align: "start", loop: false }} className="w-full">
            <CarouselContent>
              {videoIds.map((youtubeId) => (
                <CarouselItem key={youtubeId} className="basis-full">
                  <BundleVideoBlock
                    youtubeId={youtubeId}
                    displayTitle={titleFor(youtubeId)}
                    buyNowUrl={buildBuyNowUrl(youtubeId, affiliateId)}
                    shareToken={token}
                    onComplete={() =>
                      trackCompletion({ token, pageType: "bundle", youtubeId })
                    }
                    onBuyClick={() =>
                      trackBuyClick({ token, pageType: "bundle", youtubeId })
                    }
                  />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious variant="default" />
            <CarouselNext variant="default" />
            <CarouselDots />
          </Carousel>
        )}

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
