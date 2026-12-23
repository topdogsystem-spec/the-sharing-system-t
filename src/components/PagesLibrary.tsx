import { Sparkles } from "lucide-react";
import { PageCard } from "@/components/PageCard";
import type { VideoItem } from "@/components/videoCategories";
import { PAGES_CATEGORY, libraryPages } from "@/lib/library-pages";

/**
 * The Pages library — the second library on the home page, sitting directly
 * below the video library. It holds shareable pages (the Dog Food Advisor
 * Calculator today; blog articles later).
 *
 * Sharing Plus only, and for now only visible to admins and calculator
 * contributors — the same group that can use the calculator. The parent page
 * decides who sees it; this component just renders the cards.
 *
 * Pages and videos share one bundle: a rep can send a page on its own or mix
 * it with videos, up to the shared item limit.
 */
export const PagesLibrary = ({
  toast,
  isFavorite,
  toggleFavorite,
  bundlePhase,
  selectedPageIds,
  onTogglePageSelect,
  onStartBundleFromPage,
}: {
  toast: any;
  isFavorite: (categoryBadge: string, videoId: string) => boolean;
  toggleFavorite: (categoryBadge: string, video: VideoItem) => void;
  bundlePhase: "idle" | "prompt" | "build" | "naming" | "acknowledged";
  selectedPageIds: string[];
  onTogglePageSelect: (pageId: string) => void;
  onStartBundleFromPage: (
    pageId: string,
    token?: string,
    name?: string,
  ) => void;
}) => {
  return (
    <section
      id="pages"
      className="border-t border-border/60 bg-secondary/60 py-16"
    >
      <div className="container mx-auto max-w-6xl px-4">
        <div className="mb-8 text-center">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Sharing Plus
          </span>
          <h2 className="mb-3 font-heading text-3xl font-bold sm:text-4xl">
            <span className="text-primary">Pages</span> Library
          </h2>
          <p className="mx-auto max-w-2xl text-sm text-muted-foreground md:text-base">
            Share a page on its own, or mix pages and videos into one bundle.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {libraryPages.map((page) => (
            <PageCard
              key={page.id}
              page={page}
              toast={toast}
              isFavorite={isFavorite(PAGES_CATEGORY, page.id)}
              onToggleFavorite={() =>
                toggleFavorite(PAGES_CATEGORY, {
                  id: page.id,
                  name: page.title,
                })
              }
              bundlePhase={bundlePhase}
              selected={selectedPageIds.includes(page.id)}
              onToggleSelect={() => onTogglePageSelect(page.id)}
              onStartBundleFromPage={onStartBundleFromPage}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
