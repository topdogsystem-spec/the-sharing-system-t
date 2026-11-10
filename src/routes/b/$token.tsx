import { createFileRoute, notFound } from "@tanstack/react-router";
import { ShoppingBag, ExternalLink, Info } from "lucide-react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { resolveShareBundle } from "@/lib/share-bundles.functions";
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

const bundleOptions = (token: string) =>
  queryOptions<BundleData>({
    queryKey: ["share-bundle", token],
    queryFn: async () => {
      const result = await resolveShareBundle({ data: { token } });
      if (!result) throw notFound();
      return result;
    },
  });

export const Route = createFileRoute("/b/$token")({
  head: ({ loaderData }) => {
    const data = loaderData as BundleData | undefined;
    const firstId = data?.videoIds?.[0];
    const image = firstId
      ? `https://img.youtube.com/vi/${firstId}/hqdefault.jpg`
      : undefined;
    const title = "Videos from The Sharing System";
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
  loader: ({ params, context }) =>
    context.queryClient.ensureQueryData(bundleOptions(params.token)),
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
        <h1 className="font-heading text-xl font-bold text-primary sm:text-2xl mb-4">
          Videos from The Sharing System
        </h1>

        <Carousel opts={{ align: "start", loop: false }} className="w-full">
          <CarouselContent>
            {videoIds.map((youtubeId) => {
              const item = findVideoItem(youtubeId);
              const isLandscape = item?.isLandscape ?? false;
              const name = findVideoName(youtubeId);
              const displayTitle = name !== youtubeId ? name : "Video";
              const buyNowUrl = buildBuyNowUrl(youtubeId, affiliateId);
              const aspectClass = isLandscape
                ? "aspect-video"
                : "aspect-[9/16]";
              return (
                <CarouselItem key={youtubeId} className="basis-full">
                  <div className="space-y-4">
                    <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-lg">
                      <div className={`${aspectClass} w-full`}>
                        <iframe
                          className="absolute inset-0 h-full w-full"
                          src={`https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=0&playsinline=1&modestbranding=1`}
                          title={displayTitle}
                          frameBorder="0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      </div>
                    </div>
                    <h2 className="font-heading text-lg font-bold text-primary">
                      {displayTitle}
                    </h2>
                    <Button
                      asChild
                      size="lg"
                      className="w-full font-semibold text-base"
                    >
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
                </CarouselItem>
              );
            })}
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
