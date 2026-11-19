import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselDots,
} from "@/components/ui/carousel";
import { VideoCard } from "@/components/VideoCard";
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
}: Props) => {
  const showEmptySearch = searchActive && searchResults.length === 0;
  const showEmptyFavorites =
    !searchActive && isFavoritesCategory && favoritesCount === 0;
  const showEmptySubCategory =
    !searchActive && !isFavoritesCategory && displayVideos.length === 0;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const [arrowTop, setArrowTop] = useState<number | null>(null);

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

  return (
    <Carousel
      opts={{ align: "start", dragFree: true }}
      className="w-full"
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
          {displayVideos.map((item, j) => {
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
            return (
              <CarouselItem
                key={j}
                className="basis-[85%] md:basis-1/3 lg:basis-1/4"
              >
                <VideoCard
                  item={item}
                  category={searchCategory}
                  toast={toast}
                  isFavorite={isFavorite(itemCategoryBadge, item.id)}
                  onToggleFavorite={() =>
                    toggleFavorite(itemCategoryBadge, item)
                  }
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
              </CarouselItem>
            );
          })}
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
