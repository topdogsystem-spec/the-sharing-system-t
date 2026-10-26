import { useEffect, useState } from "react";
import { Loader2, MessageSquare, Star, Trash2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StarPicker, StarDisplay } from "@/components/StarRating";
import { useVideoReviews } from "@/hooks/useVideoReviews";
import { useToast } from "@/hooks/use-toast";

type VideoReviewsDialogProps = {
  youtubeId: string;
  videoName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
};

/**
 * Reviews dialog for a single video. Shows the aggregate rating, the list of
 * member reviews, and lets the signed-in member submit/edit/delete their own
 * 1–5 star rating with an optional comment (max 500 chars).
 */
export const VideoReviewsDialog = ({
  youtubeId,
  videoName,
  open,
  onOpenChange,
}: VideoReviewsDialogProps) => {
  const { reviews, summary, myReview, submitReview, deleteReview, loaded } =
    useVideoReviews(youtubeId);
  const { toast } = useToast();

  const [draftRating, setDraftRating] = useState<number>(0);
  const [draftComment, setDraftComment] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Pre-fill the form with the member's existing review when it opens.
  useEffect(() => {
    if (open && myReview) {
      setDraftRating(myReview.rating);
      setDraftComment(myReview.review ?? "");
    } else if (open) {
      setDraftRating(0);
      setDraftComment("");
    }
  }, [open, myReview]);

  const handleSubmit = async () => {
    if (draftRating < 1) {
      toast({
        title: "Select a rating",
        description: "Pick 1–5 stars to share your review.",
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    const { error } = await submitReview(draftRating, draftComment);
    setSubmitting(false);
    if (error) {
      toast({
        title: "Couldn't save review",
        description: error,
        variant: "destructive",
      });
      return;
    }
    toast({
      title: myReview ? "Review updated" : "Thanks for your review!",
      description: myReview
        ? "Your review has been updated."
        : "Your review has been added.",
    });
  };

  const handleDelete = async () => {
    if (!myReview) return;
    setDeleting(true);
    const { error } = await deleteReview();
    setDeleting(false);
    if (error) {
      toast({
        title: "Couldn't delete review",
        description: error,
        variant: "destructive",
      });
      return;
    }
    setDraftRating(0);
    setDraftComment("");
    toast({ title: "Review deleted" });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md max-h-[85vh] flex flex-col gap-0 p-0 overflow-hidden"
        aria-describedby={undefined}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="min-w-0">
            <DialogTitle className="font-heading text-lg truncate">
              Reviews
            </DialogTitle>
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {videoName}
            </p>
          </div>
          <DialogClose
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Close reviews"
          >
            <X className="h-5 w-5" />
          </DialogClose>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Aggregate */}
          <div className="flex items-center gap-4 rounded-xl border border-border bg-secondary/40 p-4">
            <div className="text-center">
              <div className="font-heading text-3xl font-bold tabular-nums">
                {summary.average.toFixed(1)}
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                {summary.count} review{summary.count !== 1 ? "s" : ""}
              </div>
            </div>
            <div className="h-10 w-px bg-border" />
            <StarDisplay value={summary.average} size={20} />
          </div>

          {/* Write / edit your review */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
              <span className="text-sm font-medium">
                {myReview ? "Your review" : "Rate this video"}
              </span>
            </div>
            <StarPicker value={draftRating} onChange={setDraftRating} />
            <Textarea
              value={draftComment}
              onChange={(e) => setDraftComment(e.target.value.slice(0, 500))}
              placeholder="Share your thoughts (optional)"
              rows={3}
              maxLength={500}
              className="resize-none text-sm"
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {draftComment.length}/500
              </span>
              <div className="flex items-center gap-2">
                {myReview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  >
                    {deleting ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Delete
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  disabled={submitting || draftRating < 1}
                  onClick={handleSubmit}
                >
                  {submitting ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  {myReview ? "Update" : "Submit"}
                </Button>
              </div>
            </div>
          </div>

          {/* Review list */}
          <div className="space-y-3">
            {!loaded ? (
              <div className="flex items-center justify-center py-6 text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading reviews…
              </div>
            ) : reviews.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                <MessageSquare className="mb-2 h-6 w-6 opacity-50" />
                <p className="text-sm">No reviews yet.</p>
                <p className="text-xs">Be the first to rate this video.</p>
              </div>
            ) : (
              reviews.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-border/70 bg-card p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">
                      {r.reviewer_name}
                    </span>
                    <StarDisplay value={r.rating} size={14} />
                  </div>
                  {r.review && (
                    <p className="text-sm text-muted-foreground leading-snug">
                      {r.review}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground/70">
                    {formatDate(r.created_at)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
