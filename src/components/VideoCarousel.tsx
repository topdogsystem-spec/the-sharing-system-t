import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselDots,
  type CarouselApi,
} from "@/components/ui/carousel";
import { VideoCard } from "@/components/VideoCard";
import { CalculatorTestCard } from "@/components/CalculatorTestCard";
import { categories } from "@/components/videoCategories";
import type { Category, VideoItem } from "@/components/videoCategories";
import type { VideoRatingSummary } from "@/hooks/useVideoReviews";

type FlatVideo = VideoItem & { categoryBadge: string };

type Props = {
  displayVideos: VideoItem[] | FlatVideo[];
  searchActive: boolean;
  activeCategory: string;
  activeCategoryData: Category;
  activeSubCategory: string | null;
  searchQuery: string;
  searchResults: FlatVideo[];
  isFavoritesCategory: boolean;
  favoritesCount: number;
  toast: any;
  isFavorite: (categoryBadge: string, videoId: string) => boolean;
  toggleFavorite: (categoryBadge: string, video: VideoItem) => void;
  ratingSummaryFor: (youtubeId: string) => VideoRatingSummary | undefined;
  onReviewsChanged: () => void;
  selectMode?: boolean;
  selectedIds?: string[];
  onToggleSelect?: (videoId: string) => void;
  bundlePhase?: "idle" | "prompt" | "build" | "naming" | "acknowledged";
  onStartBundleFromVideo?: (
    videoId: string,
    token?: string,
    name?: string,
  ) => void;
  isWatched?: (videoId: string) => boolean;
  onToggleWatched?: (videoId: string, videoName?: string) => void;
  /** Receives the Embla API once the carousel is mounted. */
  onApiReady?: (api: CarouselApi) => void;
  /** When set, the carousel scrolls to the slide index of this video id. */
  scrollToVideoId?: string | null;
  /** Called after a programmatic scroll completes (clears the trigger). */
  onScrollDone?: () => void;
  /** "grid" renders a wrapped grid (used for the All Videos view). */
  layout?: "carousel" | "grid";
};

export const VideoCarousel = ({
  displayVideos,
  searchActive,
  activeCategory,
  activeCategoryData,
  activeSubCategory,
  searchQuery,
  searchResults,
  isFavoritesCategory,
  favoritesCount,
  toast,
  isFavorite,
  toggleFavorite,
  ratingSummaryFor,
  onReviewsChanged,
  selectMode = false,
  selectedIds = [],
  onToggleSelect,
  bundlePhase = "idle" as
    "idle" | "prompt" | "build" | "naming" | "acknowledged",
  onStartBundleFromVideo,
  isWatched,
  onToggleWatched,
  onApiReady,
  scrollToVideoId,
  onScrollDone,
  layout = "carousel",
}: Props) => {
  const showEmptySearch = searchActive && searchResults.length === 0;
  const showEmptyFavorites =
    !searchActive && isFavoritesCategory && favoritesCount === 0;
  const showEmptySubCategory =
    !searchActive && !isFavoritesCategory && displayVideos.length === 0;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const [arrowTop, setArrowTop] = useState<number | null>(null);
  const [api, setApi] = useState<CarouselApi | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const measure = () => {
      const video = wrapper.querySelector<HTMLElement>("[data-video-thumb]");
      if (!video) return;
      const wRect = wrapper.getBoundingClientRect();
      const vRect = video.getBoundingClientRect();
      setArrowTop(vRect.top - wRect.top + vRect.height / 2);
    };

    measure();

    const ro = new ResizeObserver(measure);
    const video = wrapper.querySelector<HTMLElement>("[data-video-thumb]");
    if (video) ro.observe(video);

    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [displayVideos]);

  // Forward the Embla API to the parent so it can trigger programmatic scrolls.
  useEffect(() => {
    if (api && onApiReady) onApiReady(api);
  }, [api, onApiReady]);

  // Scroll to the slide containing scrollToVideoId once the API is ready.
  useEffect(() => {
    if (!api || !scrollToVideoId) return;
    const idx = displayVideos.findIndex((v) => v.id === scrollToVideoId);
    if (idx >= 0) {
      api.scrollTo(idx, true);
    }
    onScrollDone?.();
  }, [api, scrollToVideoId, displayVideos, onScrollDone]);

  if (showEmptySearch) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Try searching for a different video name.
      </div>
    );
  }

  if (showEmptyFavorites) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No favorites yet. Tap the heart on any video to save it here.
      </div>
    );
  }

  if (showEmptySubCategory) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        There are no videos for this selection at this time.
      </div>
    );
  }

  const renderCard = (item: VideoItem | FlatVideo) => {
    const searchCategory =
      searchActive && "categoryBadge" in item
        ? categories.find(
            (c) => c.badge === (item as FlatVideo).categoryBadge,
          ) || activeCategoryData
        : activeCategoryData;
    const itemCategoryBadge =
      "categoryBadge" in item
        ? (item as FlatVideo).categoryBadge
        : activeCategory;
    return item.special === "calculator" ? (
      <CalculatorTestCard name={item.name} num={item.num} />
    ) : (
      <VideoCard
        item={item}
        category={searchCategory}
        toast={toast}
        isFavorite={isFavorite(itemCategoryBadge, item.id)}
        onToggleFavorite={() => toggleFavorite(itemCategoryBadge, item)}
        ratingSummary={ratingSummaryFor(item.id)}
        onReviewsChanged={onReviewsChanged}
        selectMode={selectMode}
        selected={selectedIds.includes(item.id)}
        onToggleSelect={
          onToggleSelect ? () => onToggleSelect(item.id) : undefined
        }
        bundlePhase={bundlePhase}
        onStartBundleFromVideo={
          onStartBundleFromVideo
            ? (videoId: string, token?: string, name?: string) =>
                onStartBundleFromVideo(videoId, token, name)
            : undefined
        }
        isWatched={isWatched ? isWatched(item.id) : false}
        onToggleWatched={onToggleWatched}
      />
    );
  };

  // All Videos: a wrapped grid — the whole library is reachable by ordinary
  // scrolling instead of paging through a 40-slide strip.
  if (layout === "grid") {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {displayVideos.map((item, j) => (
          <div key={`${item.id}-${j}`} className="min-w-0">
            {renderCard(item)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <Carousel
      opts={{ align: "start", dragFree: true }}
      className="w-full"
      setApi={setApi}
      key={
        searchActive
          ? "search-" + searchQuery
          : activeCategory + (activeSubCategory || "")
      }
    >
      <div
        ref={wrapperRef}
        className="relative"
        style={
          {
            ["--arrow-top" as any]: arrowTop != null ? `${arrowTop}px` : "50%",
          } as CSSProperties
        }
      >
        <CarouselContent>
          {displayVideos.map((item, j) => (
            <CarouselItem
              key={j}
              className="basis-[85%] md:basis-1/3 lg:basis-1/4"
            >
              {renderCard(item)}
            </CarouselItem>
          ))}
        </CarouselContent>
        <div className="hidden md:block">
          <CarouselPrevious
            className="-left-12 top-[var(--arrow-top)]"
            variant="default"
          />
          <CarouselNext
            className="-right-12 top-[var(--arrow-top)]"
            variant="default"
          />
        </div>
      </div>
      <CarouselDots />
    </Carousel>
  );
};
