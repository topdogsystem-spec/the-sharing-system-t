import { useState, useEffect, useCallback } from "react";
import { Activity, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import {
  findVideoName,
  findVideoItem,
  findVideoNum,
  categories,
} from "@/components/videoCategories";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { deleteReviewAdmin } from "@/lib/reviews-admin.functions";
import { getYouTubeVideoMetas } from "@/lib/youtube-meta.functions";

type ReviewRow = {
  id: string;
  youtube_id: string;
  reviewer_name: string;
  rating: number;
  review: string | null;
  created_at: string;
};

/**
 * Resolve the owning category badge for a YouTube id (the first category
 * whose main videos or subcategory videos contain the placement).
 */
const findCategoryBadge = (youtubeId: string): string | null => {
  for (const c of categories) {
    if (c.videos.some((v) => v.id === youtubeId)) return c.badge;
    if (c.subCategories?.some((s) => s.videos.some((v) => v.id === youtubeId)))
      return c.badge;
  }
  return null;
};

type Props = {
  /** Called when a user clicks the category badge on a review. The parent
   * switches the carousel to that category (no auto-scroll to the video). */
  onJumpToVideo?: (youtubeId: string) => void;
};

/**
 * Public-facing "Share Video Experiences" card. Loads the most recent
 * reviews (readable by all signed-in members via RLS) and shows the real
 * YouTube video title, a video-number badge, a clickable category badge,
 * the reviewer, date, and review text. Super admins get a trash button on
 * each review to remove unwanted entries.
 */
export const ShareVideoExperiences = ({ onJumpToVideo }: Props = {}) => {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { isSuperAdmin } = useIsAdmin();
  const deleteReview = useServerFn(deleteReviewAdmin);
  const fetchMetas = useServerFn(getYouTubeVideoMetas);

  const fetchRecent = useCallback(async () => {
    const { data, error } = await supabase
      .from("video_reviews")
      .select("id, youtube_id, reviewer_name, rating, review, created_at")
      .order("created_at", { ascending: false })
      .limit(12);
    if (!error && data) {
      setReviews(data as ReviewRow[]);

      // Fetch the real YouTube titles for the displayed reviews (max 4 per
      // server call, so batch in groups of 4).
      const ids = Array.from(
        new Set((data as ReviewRow[]).map((r) => r.youtube_id)),
      );
      const map: Record<string, string> = {};
      for (let i = 0; i < ids.length; i += 4) {
        const batch = ids.slice(i, i + 4);
        try {
          const metas = await fetchMetas({ data: { youtubeIds: batch } });
          for (const m of metas) {
            if (m.title) map[m.youtubeId] = m.title;
          }
        } catch {
          // fail open — fall back to the library name
        }
      }
      setTitles(map);
    }
    setLoaded(true);
  }, [fetchMetas]);

  useEffect(() => {
    fetchRecent();
  }, [fetchRecent]);

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    setDeleting(true);
    try {
      await deleteReview({ data: { reviewId: pendingDeleteId } });
      setReviews((prev) => prev.filter((r) => r.id !== pendingDeleteId));
      toast.success("Review removed.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't remove review.",
      );
    } finally {
      setDeleting(false);
      setPendingDeleteId(null);
    }
  };

  return (
    <Card className="border-border/60 shadow-lg">
      <CardHeader>
        <CardTitle className="font-heading text-lg">
          Share Video Experiences
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          To share your experience, just go to the video library and click Share
          Feedback on the video that worked for you.
        </p>
      </CardHeader>
      <CardContent>
        {!loaded ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Activity className="h-4 w-4 animate-pulse" />
            Loading recent experiences…
          </div>
        ) : reviews.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            <Activity className="h-4 w-4" />
            No experiences shared yet. Be the first to share feedback on a
            video!
          </div>
        ) : (
          <ul className="max-h-[26rem] space-y-3 overflow-y-auto pr-1">
            {reviews.map((r) => {
              const ytTitle = titles[r.youtube_id];
              const libName = findVideoName(r.youtube_id);
              const videoName = ytTitle || libName || r.youtube_id;
              const item = findVideoItem(r.youtube_id);
              const num = item?.num ?? findVideoNum("", r.youtube_id);
              const categoryBadge = findCategoryBadge(r.youtube_id);
              return (
                <li
                  key={r.id}
                  className="rounded-lg border border-border bg-secondary/40 p-3"
                >
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-medium">
                          {videoName}
                        </p>
                        {num != null && (
                          <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            #{num}
                          </span>
                        )}
                        {categoryBadge && onJumpToVideo && (
                          <button
                            type="button"
                            onClick={() => onJumpToVideo(r.youtube_id)}
                            className="shrink-0 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                            title={`Go to ${categoryBadge} category`}
                          >
                            {categoryBadge}
                          </button>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        by {r.reviewer_name}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.created_at).toLocaleDateString()}
                      </span>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(r.id)}
                          className="text-muted-foreground/50 transition-colors hover:text-destructive"
                          aria-label="Remove review"
                          title="Remove review (super admin)"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {r.review && (
                    <p className="text-sm text-muted-foreground">{r.review}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <AlertDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDeleteId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this review?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the review from the Share Video
              Experiences card. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};
