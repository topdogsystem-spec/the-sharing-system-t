import { useState, useEffect, useCallback } from "react";
import {
  ExternalLink,
  Activity,
  Trash2,
  Loader2,
  PlayCircle,
} from "lucide-react";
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
import { findVideoName } from "@/components/videoCategories";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { deleteReviewAdmin } from "@/lib/reviews-admin.functions";

type ReviewRow = {
  id: string;
  youtube_id: string;
  reviewer_name: string;
  rating: number;
  review: string | null;
  created_at: string;
};

const videoLabel = (rawId: string) =>
  findVideoName(rawId) || rawId || "Unknown video";

type Props = {
  /** Called when a user clicks the "view video" badge on a review. The
   * parent switches the carousel to the right category and scrolls to it. */
  onJumpToVideo?: (youtubeId: string) => void;
};

/**
 * Public-facing "Share Video Experiences" card — mirrors the admin
 * Recent Reviews card. Loads the most recent reviews (readable by all
 * signed-in members via RLS) and shows the video name, reviewer, star
 * rating, date, and review text. Super admins get a trash button on each
 * review to remove unwanted entries.
 */
export const ShareVideoExperiences = ({ onJumpToVideo }: Props = {}) => {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { isSuperAdmin } = useIsAdmin();
  const deleteReview = useServerFn(deleteReviewAdmin);

  const fetchRecent = useCallback(async () => {
    const { data, error } = await supabase
      .from("video_reviews")
      .select("id, youtube_id, reviewer_name, rating, review, created_at")
      .order("created_at", { ascending: false })
      .limit(12);
    if (!error && data) {
      setReviews(data as ReviewRow[]);
    }
    setLoaded(true);
  }, []);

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
            {reviews.map((r) => (
              <li
                key={r.id}
                className="rounded-lg border border-border bg-secondary/40 p-3"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {videoLabel(r.youtube_id)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        by {r.reviewer_name}
                      </p>
                    </div>
                    <a
                      href={`https://www.youtube.com/watch?v=${r.youtube_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground/60 transition-colors hover:text-primary"
                      aria-label="Open on YouTube"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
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
                {onJumpToVideo && (
                  <button
                    type="button"
                    onClick={() => onJumpToVideo(r.youtube_id)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    View this video
                  </button>
                )}
              </li>
            ))}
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
