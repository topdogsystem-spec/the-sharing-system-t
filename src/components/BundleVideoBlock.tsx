import { useEffect, useRef, useState } from "react";
import { BookOpen, ExternalLink, ShoppingBag } from "lucide-react";
import { findVideoItem } from "@/components/videoCategories";
import { Button } from "@/components/ui/button";
import { useYouTubeCompletion } from "@/hooks/useYouTubeIframe";
import { TestimonialList } from "@/components/TestimonialsDialog";
import type { VideoTestimonial } from "@/lib/video-testimonials.functions";

export type BundleVideoBlockProps = {
  youtubeId: string;
  displayTitle: string;
  buyNowUrl: string;
  isActive: boolean;
  onComplete: (watchPct: number) => void;
  onBuyClick: () => void;
  onLearnMore: () => void;
  testimonials: VideoTestimonial[];
};

// A single video block: title above, the video inline below, and the action
// buttons under the video — matching the single-video share page (/v/$id).
// The inline iframe mounts for the active carousel slide AND for slides
// recently swiped away (a 3s grace period), so a bundle with many videos
// doesn't load every player at once while still catching a completion that
// fires just after the user swipes to the next slide. Inactive slides show
// a static thumbnail. The active video's iframe is always present with
// autoplay=0 and the completion hook attaches unconditionally — which is the
// configuration that reliably fires the YouTube ENDED event.
export function BundleVideoBlock({
  youtubeId,
  displayTitle,
  buyNowUrl,
  isActive,
  onComplete,
  onBuyClick,
  onLearnMore,
  testimonials,
}: BundleVideoBlockProps) {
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
