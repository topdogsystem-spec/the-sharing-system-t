import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Copy, Heart, Lock, Play } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { VideoItem, Category } from "@/components/videoCategories";
import { findVideoNum } from "@/components/videoCategories";
import { supabase } from "@/integrations/supabase/client";
import { trackVideoView, trackVideoCompletion } from "@/lib/analytics-tracking";
import { hasProductLink } from "@/lib/productLinks";
import {
  formatVideoDuration,
  getStaticVideoDuration,
} from "@/lib/videoDurations";
import { getVideoDuration } from "@/lib/video-duration.functions";
import { useServerFn } from "@tanstack/react-start";
import { getYouTubeVideoMeta } from "@/lib/youtube-meta.functions";
import { useYouTubeCompletion } from "@/hooks/useYouTubeIframe";
import { useIsMobile } from "@/hooks/use-mobile";
import { useInView } from "@/hooks/useInView";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useIsPremium } from "@/hooks/useIsPremium";
import { useAffiliateId } from "@/hooks/useAffiliateId";
import { useVideoShareLink } from "@/hooks/useVideoShareLink";
import { useVideoPageLinks } from "@/hooks/useVideoPageLinks";
import { VideoReviewsDialog } from "@/components/VideoReviewsDialog";
import { InlineVideoPlayer } from "@/components/InlineVideoPlayer";
import { AdminTestimonialsButton } from "@/components/AdminTestimonialsButton";
import { VideoCardDialogs } from "@/components/VideoCardDialogs";
import type { VideoRatingSummary } from "@/hooks/useVideoReviews";

// Videos the signed-in member has opened/played at least once during this
// browser session. Kept at module scope (not component state) so it survives
// card remounts — the carousel unmounts/remounts cards as you scroll, which
// would otherwise reset the per-card "hasViewed" flag and re-disable the
// Watched checkbox on a video the member already watched.
const sessionViewed = new Set<string>();

export const VideoCard = ({
  item,
  category,
  toast,
  isFavorite,
  onToggleFavorite,
  ratingSummary,
  onReviewsChanged,
  selectMode = false,
  selected = false,
  onToggleSelect,
  bundlePhase = "idle",
  onStartBundleFromVideo,
  isWatched = false,
  onToggleWatched,
}: {
  item: VideoItem;
  category: Category;
  toast: any;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  ratingSummary?: VideoRatingSummary;
  onReviewsChanged?: () => void;
  selectMode?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  bundlePhase?: "idle" | "prompt" | "build" | "naming" | "acknowledged";
  onStartBundleFromVideo?: (
    videoId: string,
    token?: string,
    name?: string,
  ) => void;
  isWatched?: boolean;
  onToggleWatched?: (videoId: string, videoName?: string) => void;
}) => {
  const [isInteractive, setIsInteractive] = useState(false);
  const [showUnsavePrompt, setShowUnsavePrompt] = useState(false);
  const [showFullscreen, setShowFullscreen] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  // Tracks whether this video has been opened/viewed. Kept in a module-level
  // Set so it survives card remounts (carousel scroll / re-render) within the
  // session — otherwise a watched-and-checked video would show a disabled
  // checkbox again after the card unmounts. A video already marked watched
  // (isWatched) is also treated as viewed so it can be unchecked.
  const [hasViewed, setHasViewed] = useState(
    () => sessionViewed.has(item.id) || isWatched,
  );
  // If the watched-videos list loads from the DB after this card mounts and
  // reveals this video was already watched, mark it viewed too — so the
  // checkbox stays enabled for unchecking without re-playing the video.
  useEffect(() => {
    if (isWatched) setHasViewed(true);
  }, [isWatched]);
  // Lazy-mount the YouTube embed (and its oEmbed title lookup) only once this
  // card is near the viewport. A category can hold 14+ cards and each YouTube
  // iframe pulls a full player bundle, so mounting every card up front made
  // the library slow to load. Cards mount as they scroll into view.
  const { ref: thumbRef, inView: thumbInView } = useInView<HTMLDivElement>();
  const isMobile = useIsMobile();
  const { isAdmin } = useIsAdmin();
  const { isPremium } = useIsPremium();
  // Sharing Plus Link is a premium feature: visible to paying members
  // (premium role) and admins. Non-paying members see an upgrade prompt
  // instead of the button.
  const canSharePlus = isAdmin || isPremium;
  const { affiliateId, loaded: affiliateLoaded } = useAffiliateId();
  // Safeguard: a Share Plus member must have entered their Life's Abundance
  // rep id before creating a Sharing Plus Link — the shared page's Buy Now
  // button only credits them when their affiliate id is set. Block link
  // creation (and prompt them to add it) until it is. The mint server
  // functions enforce the same check, so this is defense-in-depth UX.
  const needsAffiliateId = affiliateLoaded && !affiliateId;
  const [showAffiliatePrompt, setShowAffiliatePrompt] = useState(false);
  // While a Sharing Plus Link bundle flow is active (prompt / build / naming),
  // disable the other card buttons so the rep doesn't accidentally trigger a
  // different action mid-selection. Buttons re-enable once the flow resolves
  // to idle or acknowledged (after Save or Skip).
  const flowActive =
    bundlePhase === "prompt" ||
    bundlePhase === "build" ||
    bundlePhase === "naming";
  const flowBlocking = bundlePhase === "prompt" || bundlePhase === "naming";

  const fetchMeta = useServerFn(getYouTubeVideoMeta);
  const [ytTitle, setYtTitle] = useState<string | null>(null);

  // Runtime (length) of this video, shown beside its library number. Seeded
  // from the static duration map so it paints immediately; a video added to
  // the library without a map entry fills in from the server once in view.
  const fetchDuration = useServerFn(getVideoDuration);
  const [durationSeconds, setDurationSeconds] = useState<number | null>(() =>
    getStaticVideoDuration(item.id),
  );

  // Fetch the real YouTube video title (via oEmbed) once per card so it can
  // be shown squeezed under the library title. Deferred until the card is
  // near the viewport so a 14-card category doesn't fire 14 lookups on load.
  // Fire-and-forget; on failure we simply omit it.
  useEffect(() => {
    if (!thumbInView) return;
    let cancelled = false;
    fetchMeta({ data: { youtubeId: item.id } })
      .then((meta) => {
        if (!cancelled && meta?.title) setYtTitle(meta.title);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [item.id, fetchMeta, thumbInView]);

  // Fallback length lookup for a video that isn't in the static map yet.
  // Only fires when the card is near the viewport and the length is unknown.
  useEffect(() => {
    if (!thumbInView || durationSeconds != null) return;
    let cancelled = false;
    fetchDuration({ data: { youtubeId: item.id } })
      .then((res) => {
        if (!cancelled && res?.seconds) setDurationSeconds(res.seconds);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [item.id, fetchDuration, thumbInView, durationSeconds]);

  const {
    shareDialog,
    setShareDialog,
    copyingLink,
    copyingPage,
    openSingleLink,
    startPlusLink,
  } = useVideoShareLink({
    youtubeId: item.id,
    videoName: item.name,
    categoryBadge: category.badge,
    isLandscape: item.isLandscape,
    canSharePlus,
    toast,
  });

  // Stable library ID for this placement. Favorited videos are stored without
  // `num`, so fall back to a lookup by category + YouTube id.
  const num = item.num ?? findVideoNum(category.badge, item.id);
  const durationLabel = formatVideoDuration(durationSeconds);
  // A video's number is blue when it has a real product page and gray when its
  // Buy Now still falls back to the LA home page. A link edited on the Super
  // Admin page counts too, so the color follows the live link, not just the
  // built-in defaults.
  const linkOverrides = useVideoPageLinks();
  const hasLink = hasProductLink(item.id, linkOverrides);

  // Record a video view (play) for analytics. Fire-and-forget; only records
  // for a signed-in user. Called once per play interaction. This does NOT
  // enable the Watched checkbox — that only happens on full completion.
  const recordView = () => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void trackVideoView({
          userId: data.user.id,
          youtubeId: item.id,
          videoName: item.name,
          categoryBadge: category.badge,
        });
      }
    });
  };

  // Record a video completion (watched to the end) for analytics AND enable
  // the Watched checkbox. Fire-and-forget for analytics; only records for a
  // signed-in user. Called once per completed playback via the YouTube IFrame
  // API ENDED event. The checkbox stays disabled until the video is fully
  // watched, so members can't pre-check without finishing the video.
  const recordCompletion = () => {
    sessionViewed.add(item.id);
    setHasViewed(true);
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void trackVideoCompletion({
          userId: data.user.id,
          youtubeId: item.id,
          videoName: item.name,
          categoryBadge: category.badge,
        });
      }
    });
  };

  // Stable callbacks ref for the memoized inline player so the latest
  // recordCompletion / recordView closures are used without forcing the
  // memoized player subtree to re-render (which would reconcile the iframe
  // and remove the YouTube API's player). The inline player is memoized in
  // its own module (InlineVideoPlayer) so parent re-renders never touch it.
  const inlineCallbacksRef = useRef({
    onComplete: recordCompletion,
    onPlaying: recordView,
  });
  inlineCallbacksRef.current = {
    onComplete: recordCompletion,
    onPlaying: recordView,
  };
  const fullscreenIframeRef = useRef<HTMLIFrameElement | null>(null);
  useYouTubeCompletion(
    fullscreenIframeRef,
    item.id,
    recordCompletion,
    showFullscreen,
    recordView,
  );

  // Distinguish a tap (open fullscreen) from a drag (scroll the carousel) on
  // touch devices so the overlay button doesn't hijack carousel scrolling.
  const dragMoved = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const handleFavoriteClick = () => {
    if (isFavorite) {
      // Ask for confirmation before unsaving
      setShowUnsavePrompt(true);
    } else {
      onToggleFavorite();
    }
  };

  return (
    <div className="flex flex-col p-1 h-full justify-center">
      {/* Unified card: thumbnail + action footer grouped as one visual unit */}
      <div className="group flex flex-col w-full rounded-2xl overflow-hidden shadow-lg border border-border/50 bg-card transition-all hover:shadow-xl hover:border-primary/30">
        <div
          data-video-thumb
          ref={thumbRef}
          className={`w-full ${item.isLandscape ? "aspect-video" : "aspect-[9/16]"} overflow-hidden bg-muted relative`}
        >
          {/* Desktop: click overlay to make the iframe interactive (preserves carousel drag).
              Once clicked/interactive, it stays interactive so mouse movement doesn't
              tear down or pause the playing video. */}
          {!isInteractive && !isMobile && (
            <div
              className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
              onClick={() => {
                setIsInteractive(true);
              }}
            />
          )}
          {/* Mobile: tap overlay opens the full-viewport player. A drag guard
            keeps carousel scrolling working when the user swipes to browse. */}
          {isMobile && !showFullscreen && (
            <div
              className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer"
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
                if (!dragMoved.current) {
                  setShowFullscreen(true);
                }
              }}
            >
              <span className="flex items-center justify-center w-12 h-12 rounded-full bg-black/55 backdrop-blur-sm text-white shadow-lg ring-1 ring-white/20">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
            </div>
          )}
          {/* The embed mounts only once the card is near the viewport (or the
              member has clicked to play it), so off-screen cards cost nothing. */}
          {(thumbInView || isInteractive) && (
            <InlineVideoPlayer
              videoId={item.id}
              src={`https://www.youtube.com/embed/${item.id}?rel=0&enablejsapi=1`}
              title={category.badge}
              enabled={isInteractive && !isMobile}
              callbacksRef={inlineCallbacksRef}
            />
          )}
          {/* Admin select-mode overlay: tap to add/remove this video from the
            current bundle selection (max 4). Shown only when select mode is on. */}
          {selectMode && (
            <button
              type="button"
              aria-label={selected ? "Remove from bundle" : "Add to bundle"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect?.();
              }}
              className={`absolute inset-0 z-20 flex items-center justify-center transition-colors ${
                selected ? "bg-primary/30" : "bg-black/40 hover:bg-black/30"
              }`}
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full border-2 shadow-lg transition-colors ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-white/80 bg-white/20 text-white"
                }`}
              >
                {selected ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <span className="text-lg font-bold leading-none">+</span>
                )}
              </span>
            </button>
          )}
        </div>
        {/* Action footer — info + controls grouped as one region */}
        <div className="flex flex-col gap-1 p-3 border-t border-border/40">
          <div className="flex flex-col">
            {(num != null || durationLabel) && (
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium tabular-nums">
                {num != null && (
                  <span
                    className={
                      hasLink ? "text-primary" : "text-muted-foreground/70"
                    }
                  >
                    #{num}
                  </span>
                )}
                {num != null && durationLabel && (
                  <span className="text-muted-foreground/80" aria-hidden="true">
                    ·
                  </span>
                )}
                {durationLabel && (
                  <span className="text-muted-foreground/80">
                    {durationLabel}
                  </span>
                )}
              </div>
            )}
            <h3 className="text-primary font-heading font-semibold text-center text-sm leading-tight line-clamp-2">
              {item.name || `${category.badge} — ${item.id}`}
            </h3>
          </div>
          {ytTitle && (
            <p className="text-center text-[11px] leading-tight text-muted-foreground/80 line-clamp-1 mt-0.5">
              {ytTitle}
            </p>
          )}
          <div className="flex items-center justify-between gap-1.5 mb-1.5 -mt-0.5">
            <label
              className={`flex items-center gap-1.5 text-xs select-none ${
                hasViewed ? "cursor-pointer" : "cursor-not-allowed opacity-60"
              }`}
              title={
                hasViewed
                  ? "Mark this video as watched"
                  : "Watch the video first to enable this checkbox"
              }
            >
              <Checkbox
                checked={isWatched}
                disabled={!hasViewed || flowActive}
                onCheckedChange={(checked) => {
                  if (!hasViewed) return;
                  if (checked) {
                    onToggleWatched?.(item.id, item.name);
                  } else {
                    onToggleWatched?.(item.id, item.name);
                  }
                }}
                aria-label="Watched"
              />
              <span
                className={
                  hasViewed
                    ? "text-primary font-medium text-[10px]"
                    : "text-muted-foreground text-[10px]"
                }
              >
                Watched
              </span>
            </label>
            <button
              type="button"
              onClick={() => setShowReviews(true)}
              className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary transition-colors hover:bg-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Share Experience
            </button>
            <button
              type="button"
              onClick={handleFavoriteClick}
              disabled={flowActive}
              aria-label={
                isFavorite ? "Remove from favorites" : "Add to favorites"
              }
              title={isFavorite ? "Remove from favorites" : "Add to favorites"}
              className="rounded-full p-1 transition-colors hover:bg-destructive/10 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Heart
                className={`h-5 w-5 text-destructive transition-colors ${
                  isFavorite ? "fill-destructive" : "fill-none"
                }`}
                strokeWidth={2}
              />
            </button>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="w-full text-xs rounded-full"
            disabled={(canSharePlus && copyingLink) || flowBlocking}
            onClick={async () => {
              // Build mode: the Sharing Link button also adds/removes this video
              // from the bundle — same as Sharing Plus Link — so the share dialog
              // never opens mid-selection. It only opens after the naming phase.
              if (bundlePhase === "build") {
                onToggleSelect?.();
                return;
              }
              if (canSharePlus && needsAffiliateId) {
                setShowAffiliatePrompt(true);
                return;
              }
              await openSingleLink();
            }}
          >
            <Copy className="w-3 h-3 mr-2" />
            {canSharePlus && copyingLink
              ? "Creating link…"
              : bundlePhase === "build"
                ? selected
                  ? "Remove from bundle"
                  : "Add to bundle"
                : "Sharing Link"}
          </Button>
          {canSharePlus ? (
            <Button
              variant="default"
              size="sm"
              className="w-full text-xs rounded-full"
              disabled={copyingPage}
              onClick={async () => {
                // Build mode: Sharing Plus Link adds/removes this video from the
                // bundle instead of copying a single link.
                if (bundlePhase === "build") {
                  onToggleSelect?.();
                  return;
                }
                if (needsAffiliateId) {
                  setShowAffiliatePrompt(true);
                  return;
                }
                // Start the bundle flow — the share dialog opens at the END of
                // the flow (after the rep finalizes their video selections), not
                // here on the first click. Passing the minted single-video token
                // lets the naming phase tag it if they choose "No" (single video).
                const token = await startPlusLink();
                if (!token) return;
                onStartBundleFromVideo?.(item.id, token, item.name);
              }}
            >
              <Copy className="w-3 h-3 mr-2" />
              {copyingPage
                ? "Creating link…"
                : bundlePhase === "build"
                  ? selected
                    ? "Remove from bundle"
                    : "Add to bundle"
                  : "Sharing Plus Link"}
            </Button>
          ) : (
            /* Non-paying members see a locked button that links to the stats
            page where they can upgrade to premium (or claim the 30-day
            promotion) to unlock this feature. Styled with the same dark
            primary fill as the active button so the premium feature stays
            visually prominent; the Lock icon signals it's gated. */
            <Button
              variant="default"
              size="sm"
              className="w-full text-xs rounded-full"
              onClick={() => {
                window.location.href = "/my-stats";
              }}
            >
              <Lock className="w-3 h-3 mr-2" />
              Upgrade to Sharing Plus
            </Button>
          )}
          {/* Admin-only: manage the testimonials shown on this video's
              Sharing Plus page (max 4 per video). */}
          {isAdmin && (
            <AdminTestimonialsButton
              youtubeId={item.id}
              videoName={item.name || `${category.badge} — ${item.id}`}
              disabled={flowBlocking}
            />
          )}
        </div>
      </div>
      <VideoReviewsDialog
        youtubeId={item.id}
        videoName={item.name || `${category.badge} — ${item.id}`}
        ytTitle={ytTitle}
        open={showReviews}
        onOpenChange={(v) => {
          setShowReviews(v);
          if (!v) onReviewsChanged?.();
        }}
      />

      <VideoCardDialogs
        item={item}
        category={category}
        showAffiliatePrompt={showAffiliatePrompt}
        onAffiliatePromptChange={setShowAffiliatePrompt}
        showUnsavePrompt={showUnsavePrompt}
        onUnsavePromptChange={setShowUnsavePrompt}
        onConfirmUnsave={() => {
          onToggleFavorite();
          setShowUnsavePrompt(false);
        }}
        showFullscreen={showFullscreen}
        onFullscreenChange={setShowFullscreen}
        fullscreenIframeRef={fullscreenIframeRef}
        shareDialog={shareDialog}
        onShareDialogChange={setShareDialog}
      />
    </div>
  );
};

export type { VideoItem, Category };
