import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BookOpen, Calculator, Copy, Eye, Heart, Sparkles } from "lucide-react";
import type { LibraryPage } from "@/lib/library-pages";
import { blogSlugFromPageId } from "@/lib/blog-types";
import { BlogPreviewDialog } from "@/components/BlogPreviewDialog";
import { VideoReviewsDialog } from "@/components/VideoReviewsDialog";
import { usePageShareLink } from "@/hooks/usePageShareLink";

/**
 * A card in the Pages library. Pages are Sharing Plus content: a member can
 * send one on its own or mix it into a bundle with videos.
 *
 * The card carries the same three actions as a video card — Share Experience,
 * Favorite, and Sharing Plus Link — but no Watched checkbox and no plain
 * "Sharing Link" button, because a page only exists as a Sharing Plus share.
 */
export const PageCard = ({
  page,
  toast,
  isFavorite,
  onToggleFavorite,
  bundlePhase = "idle",
  selected = false,
  onToggleSelect,
  onStartBundleFromPage,
}: {
  page: LibraryPage;
  toast: any;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  bundlePhase?: "idle" | "prompt" | "build" | "naming" | "acknowledged";
  selected?: boolean;
  onToggleSelect?: () => void;
  onStartBundleFromPage?: (
    pageId: string,
    token?: string,
    name?: string,
  ) => void;
}) => {
  const [showReviews, setShowReviews] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  // Blog cards carry a `blog:<slug>` id — the slug fetches the article body
  // for the preview dialog.
  const blogSlug = page.kind === "blog" ? blogSlugFromPageId(page.id) : null;
  // A cover image that must not be cropped (the calculator shot) keeps its own
  // shape instead of filling the 16:9 frame.
  const naturalImage = page.imageFit === "natural";
  const { mint, copying } = usePageShareLink({
    pageId: page.id,
    toast,
    bundlePhase,
  });
  const flowBlocking = bundlePhase === "prompt" || bundlePhase === "naming";

  const handleSharePlus = async () => {
    // Build mode: the button adds/removes this page from the bundle instead of
    // starting a new share flow.
    if (bundlePhase === "build") {
      onToggleSelect?.();
      return;
    }
    const token = await mint();
    if (token) onStartBundleFromPage?.(page.id, token, page.title);
  };

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/50 bg-card shadow-lg transition-all hover:border-primary/30 hover:shadow-xl">
      {/* Preview — a blog article leads with its header image; the calculator
          has no cover, so it shows its subject glyph on a primary-tinted field. */}
      <div
        className={`relative w-full overflow-hidden bg-primary/10 ${
          naturalImage ? "" : "flex aspect-[16/9] items-center justify-center"
        }`}
      >
        {page.imageUrl ? (
          <img
            src={page.imageUrl}
            alt={page.title}
            className={
              naturalImage
                ? "block h-auto w-full"
                : "absolute inset-0 h-full w-full object-cover"
            }
            loading="lazy"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            {page.kind === "blog" ? (
              <BookOpen className="h-8 w-8" />
            ) : (
              <Calculator className="h-8 w-8" />
            )}
          </div>
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
          <Sparkles className="h-3 w-3" />
          Sharing Plus
        </span>
        {bundlePhase === "build" && (
          <button
            type="button"
            aria-label={selected ? "Remove from bundle" : "Add to bundle"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.();
            }}
            className={`absolute inset-0 flex items-center justify-center transition-colors ${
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
                <span className="text-lg font-bold leading-none">✓</span>
              ) : (
                <span className="text-lg font-bold leading-none">+</span>
              )}
            </span>
          </button>
        )}
        {blogSlug && (
          <button
            type="button"
            aria-label={`Preview ${page.title}`}
            title="Preview article"
            onClick={(e) => {
              e.stopPropagation();
              setShowPreview(true);
            }}
            className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-background/90 text-primary shadow-md transition-colors hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Eye className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Action footer — mirrors the video card footer */}
      <div className="flex flex-1 flex-col gap-1 border-t border-border/40 p-3">
        <h3 className="text-center font-heading text-sm font-semibold leading-tight text-primary">
          {page.title}
        </h3>
        <p className="text-center text-[11px] leading-tight text-muted-foreground line-clamp-2">
          {page.tagline}
        </p>

        <div className="mb-1.5 mt-1 flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setShowReviews(true)}
            className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary transition-colors hover:bg-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Share Experience
          </button>
          <button
            type="button"
            onClick={onToggleFavorite}
            disabled={flowBlocking}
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
          variant="default"
          size="sm"
          className="w-full rounded-full text-xs"
          disabled={copying || flowBlocking}
          onClick={handleSharePlus}
        >
          <Copy className="mr-2 h-3 w-3" />
          {copying
            ? "Creating link…"
            : bundlePhase === "build"
              ? selected
                ? "Remove from bundle"
                : "Add to bundle"
              : "Sharing Plus Link"}
        </Button>
      </div>

      <VideoReviewsDialog
        youtubeId={`page:${page.id}`}
        videoName={page.title}
        subjectNoun="page"
        open={showReviews}
        onOpenChange={setShowReviews}
      />

      {blogSlug && (
        <BlogPreviewDialog
          slug={blogSlug}
          title={page.title}
          open={showPreview}
          onOpenChange={setShowPreview}
        />
      )}
    </div>
  );
};
