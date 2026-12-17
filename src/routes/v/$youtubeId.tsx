import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ShoppingBag,
  ExternalLink,
  Info,
  Loader2,
  BookOpen,
} from "lucide-react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { findVideoItem, findVideoName } from "@/components/videoCategories";
import { buildBuyNowUrl } from "@/lib/productLinks";
import { videoPageLinksQueryOptions } from "@/lib/video-page-links";
import { resolveShareToken } from "@/lib/share-tokens.functions";
import { resolveVideoAlias } from "@/lib/video-aliases.functions";
import { getYouTubeVideoMeta } from "@/lib/youtube-meta.functions";
import { getVideoPageConfig } from "@/lib/videoPageConfig";
import { useShareTracking } from "@/lib/share-tracking";
import { useYouTubeCompletion } from "@/hooks/useYouTubeIframe";
import { useServerFn } from "@tanstack/react-start";
import { getVideoTestimonials } from "@/lib/video-testimonials.functions";
import { TestimonialList } from "@/components/TestimonialsDialog";
import type { VideoTestimonial } from "@/lib/video-testimonials.functions";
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

type YouTubeMeta = { title: string | null; authorName: string | null };
type SearchParams = { t?: string };
type LoaderData = { title: string | null; affiliateId: string | null };

const youtubeMetaOptions = (youtubeId: string) =>
  queryOptions<YouTubeMeta>({
    queryKey: ["youtube-meta", youtubeId],
    queryFn: async (): Promise<YouTubeMeta> => {
      try {
        return await getYouTubeVideoMeta({ data: { youtubeId } });
      } catch {
        return { title: null, authorName: null };
      }
    },
  });

export const Route = createFileRoute("/v/$youtubeId")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    t: typeof search.t === "string" ? search.t : undefined,
  }),
  head: ({ params, loaderData }) => {
    // Prefer the rep-chosen custom title (saved on the share_tokens row and
    // resolved server-side via the opaque ?t= token). Fall back to the
    // library video name, then the generic app name.
    const customTitle = (loaderData as LoaderData | undefined)?.title;
    const descriptiveName = findVideoName(params.youtubeId);
    const pageName =
      customTitle?.trim() ||
      (descriptiveName === params.youtubeId
        ? "The Sharing System"
        : descriptiveName);
    const title = `${pageName} — The Sharing System`;
    const description = `Watch "${pageName}" and learn about Life's Abundance.`;
    // hqdefault.jpg always exists for Shorts (maxresdefault often does not),
    // so every share link reliably gets a preview thumbnail in texts & social.
    const image = `https://img.youtube.com/vi/${params.youtubeId}/hqdefault.jpg`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:image", content: image },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: image },
      ],
    };
  },
  loaderDeps: ({ search }: { search: SearchParams }) => ({ t: search.t }),
  loader: async ({
    params,
    deps,
    context,
  }: {
    params: { youtubeId: string };
    deps: { t?: string };
    context: any;
  }) => {
    const t = deps.t;
    // If this video was replaced, send the visitor to the current upload so
    // older links keep working. On lookup failure, keep the URL's id.
    let currentId = params.youtubeId;
    try {
      const resolved = await resolveVideoAlias({
        data: { youtubeId: params.youtubeId },
      });
      currentId = resolved.youtubeId;
    } catch {
      // keep the id from the URL
    }
    if (currentId !== params.youtubeId) {
      throw redirect({
        to: "/v/$youtubeId",
        params: { youtubeId: currentId },
        search: { t },
      });
    }
    await context.queryClient.ensureQueryData(
      youtubeMetaOptions(params.youtubeId),
    );
    // Links edited on the Super Admin page — primed here so the Shop Now /
    // Learn More buttons never point at a stale product page.
    await context.queryClient.ensureQueryData(videoPageLinksQueryOptions);
    // Resolve the opaque share token server-side during SSR so social crawlers,
    // iMessage, SMS apps, etc. receive the rep-chosen custom title in og:title/meta.
    let title: string | null = null;
    let affiliateId: string | null = null;
    if (t) {
      try {
        const resolved = await resolveShareToken({ data: { token: t } });
        title = resolved?.title ?? null;
        affiliateId = resolved?.affiliateId ?? null;
      } catch {
        // invalid / unknown token — no custom title
      }
    }
    return { title, affiliateId };
  },
  component: VideoPage,
});

function VideoPage() {
  const { youtubeId } = Route.useParams();
  const navigate = useNavigate();
  const { data: meta } = useSuspenseQuery(youtubeMetaOptions(youtubeId));
  const { data: linkOverrides } = useSuspenseQuery(videoPageLinksQueryOptions);

  const resolveToken = useServerFn(resolveShareToken);
  const fetchTestimonials = useServerFn(getVideoTestimonials);
  const [testimonials, setTestimonials] = useState<VideoTestimonial[]>([]);
  const { trackView, trackBuyClick, trackCompletion, trackLearnMore } =
    useShareTracking();
  const [tokenAffiliateId, setTokenAffiliateId] = useState<string | null>(null);
  // Read token synchronously on initial render so it's immediately available
  // to completion handlers and avoid closure staleness.
  const [shareToken, setShareToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URL(window.location.href).searchParams.get("t");
  });
  const shareTokenRef = useRef<string | null>(shareToken);
  shareTokenRef.current = shareToken;
  const [profileAffiliateId, setProfileAffiliateId] = useState<string | null>(
    null,
  );
  const [ready, setReady] = useState(false);

  // IFrame API ref for completion tracking on the share page. The hook
  // reports the fraction of the video actually watched (0..1); we forward
  // it so partial watches and re-watches both record.
  const videoIframeRef = useRef<HTMLIFrameElement | null>(null);
  useYouTubeCompletion(videoIframeRef, youtubeId, (watchPct) => {
    const currentToken =
      shareTokenRef.current ||
      (typeof window !== "undefined"
        ? new URL(window.location.href).searchParams.get("t")
        : null);
    if (currentToken) {
      trackCompletion({
        token: currentToken,
        pageType: "video",
        youtubeId,
        watchPct,
      });
    }
  });

  const videoItem = findVideoItem(youtubeId);
  const videoName = findVideoName(youtubeId);
  const hasVideo = videoName !== youtubeId;
  const isLandscape = videoItem?.isLandscape ?? false;
  const actualTitle = meta.title;
  // Prefer the real YouTube title; fall back to the descriptive title when
  // the oEmbed lookup fails or is unavailable.
  const displayTitle = actualTitle ?? (hasVideo ? videoName : "Video");

  const pageConfig = getVideoPageConfig(youtubeId);
  const hasCarousel = (pageConfig.productImages?.length ?? 0) > 0;
  const hasAccordions = (pageConfig.accordions?.length ?? 0) > 0;

  // Credit comes from the opaque share token in the URL (?t=...), resolved
  // server-side to the sharing rep's affiliate id. The raw affiliate id never
  // appears in the share link, so a non-entitled rep can't self-credit by
  // editing it. A signed-in rep viewing their own page (no token) falls back
  // to their own profile affiliate id.
  useEffect(() => {
    let active = true;
    (async () => {
      const url = new URL(window.location.href);
      const t = url.searchParams.get("t");
      if (t) {
        setShareToken(t);
        try {
          const resolved = await resolveToken({ data: { token: t } });
          if (active && resolved?.affiliateId)
            setTokenAffiliateId(resolved.affiliateId);
        } catch {
          // invalid / unknown tokens resolve to no credit
        }
        // Record a page view attributed to the sharing rep via their token.
        // Fire-and-forget — never blocks the page.
        trackView({ token: t, pageType: "video", youtubeId });
      }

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
          setProfileAffiliateId(data.affiliate_id);
        }
      }
      if (active) setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Load this video's admin-curated testimonials (fire-and-forget).
  useEffect(() => {
    let active = true;
    fetchTestimonials({ data: { youtubeId } })
      .then((rows) => {
        if (active) setTestimonials(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [youtubeId, fetchTestimonials]);

  // Token credit always wins; the profile id is only a fallback for a rep
  // viewing their own page directly (no share token in the URL).
  const creditId = tokenAffiliateId || profileAffiliateId;
  const buyNowUrl = buildBuyNowUrl(youtubeId, creditId, linkOverrides);

  const aspectClass = isLandscape ? "aspect-video" : "aspect-[9/16]";
  // Cap portrait video width on desktop so its 9:16 height never exceeds the
  // viewport (leaving room for the title + buttons below). Landscape videos
  // fill the container width naturally.
  const videoWrapClass = isLandscape
    ? "w-full"
    : "mx-auto w-full md:max-w-[min(100%,calc((100dvh-200px)*9/16))]";

  const videoSlide = (
    <div className="w-full">
      <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-lg">
        <div className={`${aspectClass} w-full`}>
          <iframe
            ref={videoIframeRef}
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=0&playsinline=1&modestbranding=1&enablejsapi=1`}
            title={displayTitle}
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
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

      <div className="mx-auto flex min-h-screen max-w-2xl flex-col items-center px-4 py-6 sm:py-10">
        <div className={videoWrapClass}>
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
                          alt={`${displayTitle} — product image ${i + 1}`}
                          className="absolute inset-0 h-full w-full object-contain"
                          loading="lazy"
                        />
                      </div>
                    </div>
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
          ) : (
            videoSlide
          )}

          {/* Shop Now + Learn More */}
          <div className="mt-4 space-y-3">
            {ready ? (
              <div className="flex flex-col gap-3">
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
                    onClick={() => {
                      if (shareToken) {
                        trackLearnMore({
                          token: shareToken,
                          pageType: "video",
                          youtubeId,
                        });
                      }
                    }}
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
                    onClick={() => {
                      if (shareToken) {
                        trackBuyClick({
                          token: shareToken,
                          pageType: "video",
                          youtubeId,
                        });
                      }
                    }}
                  >
                    <ShoppingBag className="mr-2 h-5 w-5" />
                    Shop Now
                    <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
                  </a>
                </Button>
              </div>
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

            {/* Admin-curated testimonials for this video */}
            <TestimonialList testimonials={testimonials} />

            {/* See More Reviews — same destination as Learn More */}
            <div className="pt-1 text-center">
              <a
                href={buyNowUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                onClick={() => {
                  if (shareToken) {
                    trackLearnMore({
                      token: shareToken,
                      pageType: "video",
                      youtubeId,
                    });
                  }
                }}
              >
                See More Reviews
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>
            </div>

            {!creditId && ready && (
              <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  This link is not yet tied to a representative. If you're a
                  rep, add your Life's Abundance ID on your{" "}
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
      </div>
    </div>
  );
}
