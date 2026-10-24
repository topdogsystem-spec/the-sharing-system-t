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
}: Props) => {
  const showEmptySearch = searchActive && searchResults.length === 0;
  const showEmptyFavorites =
    !searchActive && isFavoritesCategory && favoritesCount === 0;
  const showEmptySubCategory =
    !searchActive && !isFavoritesCategory && displayVideos.length === 0;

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
      <div className="relative">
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
                className="basis-[40%] md:basis-1/3 lg:basis-1/4"
              >
                <VideoCard
                  item={item}
                  category={searchCategory}
                  toast={toast}
                  isFavorite={isFavorite(itemCategoryBadge, item.id)}
                  onToggleFavorite={() =>
                    toggleFavorite(itemCategoryBadge, item)
                  }
                />
              </CarouselItem>
            );
          })}
        </CarouselContent>
        <div className="hidden md:block">
          <CarouselPrevious className="-left-12" variant="default" />
          <CarouselNext className="-right-12" variant="default" />
        </div>
      </div>
      <CarouselDots />
    </Carousel>
  );
};
