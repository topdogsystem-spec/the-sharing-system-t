import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ShoppingBag,
  ExternalLink,
  Info,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { findVideoItem, findVideoName } from "@/components/videoCategories";
import { buildBuyNowUrl } from "@/lib/productLinks";
import { getVideoPageConfig } from "@/lib/videoPageConfig";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
} from "@/components/ui/carousel";

export const Route = createFileRoute("/v/$youtubeId")({
  head: ({ params }) => {
    const name = findVideoName(params.youtubeId);
    const title =
      name === params.youtubeId
        ? "The Sharing System — Video"
        : `${name} — The Sharing System`;
    const description = `Watch "${name}" and learn about Life's Abundance.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: VideoPage,
});

function VideoPage() {
  const { youtubeId } = Route.useParams();
  const navigate = useNavigate();

  const [affiliateId, setAffiliateId] = useState<string | null>(null);
  const [refId, setRefId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const videoItem = findVideoItem(youtubeId);
  const videoName = findVideoName(youtubeId);
  const hasVideo = videoName !== youtubeId;
  const isLandscape = videoItem?.isLandscape ?? false;

  const pageConfig = getVideoPageConfig(youtubeId);
  const hasCarousel = (pageConfig.productImages?.length ?? 0) > 0;
  const hasAccordions = (pageConfig.accordions?.length ?? 0) > 0;

  // Read the `?ref=` affiliate id from the share link (credit follows the link,
  // not the prospect's login). Also try the signed-in rep's own profile id.
  useEffect(() => {
    let active = true;
    (async () => {
      const url = new URL(window.location.href);
      const ref = url.searchParams.get("ref");
      if (ref) setRefId(ref);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (active && user) {
        const { data } = await supabase
          .from("profiles")
          .select("affiliate_id")
          .eq("id", user.id)
          .maybeSingle();
        if (active && data?.affiliate_id) {
          setAffiliateId(data.affiliate_id);
        }
      }
      if (active) setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const creditId = affiliateId || refId;
  const buyNowUrl = buildBuyNowUrl(youtubeId, creditId);

  const aspectClass = isLandscape ? "aspect-video" : "aspect-[9/16]";

  const videoSlide = (
    <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-lg">
      <div className={`${aspectClass} w-full`}>
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=0&playsinline=1&modestbranding=1`}
          title={videoName}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-background font-sans">
      {/* Ambient brand backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, color-mix(in oklab, var(--primary) 18%, transparent), transparent 70%)",
        }}
      />

      <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-6 sm:py-10">
        {/* Minimal back link — no header bar */}
        <button
          type="button"
          onClick={() => navigate({ to: "/" })}
          className="mb-4 inline-flex items-center gap-1 self-start text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        {/* Video — the centerpiece, loads first */}
        {hasCarousel ? (
          <Carousel opts={{ align: "start", loop: false }} className="w-full">
            <CarouselContent>
              <CarouselItem>{videoSlide}</CarouselItem>
              {pageConfig.productImages!.map((src, i) => (
                <CarouselItem key={i}>
                  <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-lg">
                    <div className={`${aspectClass} w-full`}>
                      <img
                        src={src}
                        alt={`${videoName} — product image ${i + 1}`}
                        className="absolute inset-0 h-full w-full object-contain"
                        loading="lazy"
                      />
                    </div>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            <div className="hidden md:block">
              <CarouselPrevious variant="default" />
              <CarouselNext variant="default" />
            </div>
            <CarouselDots />
          </Carousel>
        ) : (
          videoSlide
        )}

        {/* Title */}
        <h1 className="mt-5 font-heading text-xl font-bold text-primary sm:text-2xl">
          {hasVideo ? videoName : "Video"}
        </h1>

        {/* Buy Now */}
        <div className="mt-4 space-y-3">
          {ready ? (
            <Button
              asChild
              size="lg"
              className="w-full font-semibold text-base"
            >
              <a
                href={buyNowUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Buy ${videoName} on Life's Abundance`}
              >
                <ShoppingBag className="mr-2 h-5 w-5" />
                Buy Now
                <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
              </a>
            </Button>
          ) : (
            <Button
              size="lg"
              disabled
              className="w-full font-semibold text-base"
            >
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading…
            </Button>
          )}

          {!creditId && ready && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                This link is not yet tied to a representative. If you're a rep,
                add your Life's Abundance ID on your{" "}
                <button
                  type="button"
                  onClick={() => navigate({ to: "/profile" })}
                  className="font-medium text-primary hover:underline"
                >
                  My Profile
                </button>{" "}
                page so purchases are credited to you.
              </span>
            </div>
          )}
        </div>

        {/* Optional accordions — product description, ingredients, etc. */}
        {hasAccordions && (
          <Accordion type="single" collapsible className="mt-6 w-full">
            {pageConfig.accordions!.map((section, i) => (
              <AccordionItem
                key={i}
                value={`section-${i}`}
                className="border-border"
              >
                <AccordionTrigger className="text-left text-base font-medium text-foreground hover:no-underline">
                  {section.title}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {section.content}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}

        {/* Footer */}
        <p className="mt-auto pt-8 text-center text-xs text-muted-foreground">
          The Sharing System — share to inform, not to intrude.
        </p>
      </div>
    </div>
  );
}
