import { createFileRoute, notFound } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ShoppingBag, ExternalLink, Info, Play } from "lucide-react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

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
} from "@/components/ui/carousel";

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

function BundleVideoSlide({
  youtubeId,
  displayTitle,
  buyNowUrl,
}: {
  youtubeId: string;
  displayTitle: string;
  buyNowUrl: string;
}) {
  const item = findVideoItem(youtubeId);
  const isLandscape = item?.isLandscape ?? false;
  const aspectClass = isLandscape ? "aspect-video" : "aspect-[9/16]";

  // The YouTube iframe eats touch events, which breaks carousel swiping on
  // mobile Safari. So we render the YouTube thumbnail with a play overlay
  // until the user taps it; only then does the live iframe mount. A drag
  // guard keeps a swipe from triggering play.
  const [active, setActive] = useState(false);
  const dragMoved = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  return (
    <div className="space-y-4">
      <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-lg">
        <div className={`${aspectClass} w-full`}>
          {active ? (
            <iframe
              className="absolute inset-0 h-full w-full"
              src={`https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=1&playsinline=1&modestbranding=1`}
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
              onTouchStart={(e) => {
                dragMoved.current = false;
                touchStart.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }}
              onTouchMove={(e) => {
                if (!touchStart.current) return;
                const dx = Math.abs(
                  e.touches[0].clientX - touchStart.current.x,
                );
                const dy = Math.abs(
                  e.touches[0].clientY - touchStart.current.y,
                );
                if (dx > 10 || dy > 10) dragMoved.current = true;
              }}
              onClick={() => {
                if (!dragMoved.current) setActive(true);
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
                  <Play className="h-6 w-6 fill-current ml-0.5" />
                </span>
              </span>
            </button>
          )}
        </div>
      </div>
      <h2 className="font-heading text-lg font-bold text-primary">
        {displayTitle}
      </h2>
      <Button asChild size="lg" className="w-full font-semibold text-base">
        <a
          href={buyNowUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Buy ${displayTitle} on Life's Abundance`}
        >
          <ShoppingBag className="mr-2 h-5 w-5" />
          Buy Now
          <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
        </a>
      </Button>
    </div>
  );
}

function BundlePage() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery(bundleOptions(token));
  const affiliateId = data.affiliateId;
  const videoIds = data.videoIds;
  const { data: metas } = useSuspenseQuery(bundleMetasOptions(videoIds));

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
        <Carousel opts={{ align: "start", loop: false }} className="w-full">
          <CarouselContent>
            {videoIds.map((youtubeId) => (
              <CarouselItem key={youtubeId} className="basis-full">
                <BundleVideoSlide
                  youtubeId={youtubeId}
                  displayTitle={titleFor(youtubeId)}
                  buyNowUrl={buildBuyNowUrl(youtubeId, affiliateId)}
                />
              </CarouselItem>
            ))}
          </CarouselContent>
          <div className="flex items-center justify-between gap-4 mt-4 md:hidden">
            <CarouselPrevious
              variant="default"
              className="relative left-0 top-0 -translate-y-0"
            />
            <CarouselNext
              variant="default"
              className="relative right-0 top-0 -translate-y-0"
            />
          </div>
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
