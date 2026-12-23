import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useVideoReviews } from "@/hooks/useVideoReviews";
import { useToast } from "@/hooks/use-toast";

type VideoReviewsDialogProps = {
  youtubeId: string;
  videoName: string;
  /** The real YouTube video title, passed from the card so it can be shown
   * as validation of the video the member is reviewing. May be null while
   * loading or if the oEmbed fetch failed. */
  ytTitle?: string | null;
  /** What is being reviewed — a video (default) or a page from the Pages
   * library. Only changes the wording. */
  subjectNoun?: "video" | "page";
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const MAX_CHARS = 300;

/**
 * Dialog for a member to share their experience with a video or a page. Shows
 * the library name (plus the real YouTube title for a video) as validation of
 * what is being reviewed, a 300-char comment area, and (if the member already
 * has an entry) a delete button. The star rating picker and the list of other
 * reviews have been removed — this is purely the member's own experience.
 */
export const VideoReviewsDialog = ({
  youtubeId,
  videoName,
  ytTitle,
  subjectNoun = "video",
  open,
  onOpenChange,
}: VideoReviewsDialogProps) => {
  const { myReview, submitReview, deleteReview, loaded } =
    useVideoReviews(youtubeId);
  const { toast } = useToast();

  const [draftComment, setDraftComment] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Pre-fill the form with the member's existing review when it opens.
  useEffect(() => {
    if (open && myReview) {
      setDraftComment(myReview.review ?? "");
    } else if (open) {
      setDraftComment("");
    }
  }, [open, myReview]);

  const handleSubmit = async () => {
    setSubmitting(true);
    // The rating column is NOT NULL in the DB but the star picker has been
    // removed from the UI, so we always submit a default of 5.
    const { error } = await submitReview(5, draftComment);
    setSubmitting(false);
    if (error) {
      toast({
        title: "Couldn't save your experience",
        description: error,
        variant: "destructive",
      });
      return;
    }
    toast({
      title: myReview ? "Experience updated" : "Thanks for sharing!",
      description: myReview
        ? `Your ${subjectNoun} experience has been updated.`
        : `Your ${subjectNoun} experience has been shared.`,
    });
  };

  const handleDelete = async () => {
    if (!myReview) return;
    setDeleting(true);
    const { error } = await deleteReview();
    setDeleting(false);
    if (error) {
      toast({
        title: "Couldn't delete",
        description: error,
        variant: "destructive",
      });
      return;
    }
    setDraftComment("");
    toast({ title: "Experience deleted" });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md max-h-[85vh] flex flex-col gap-0 p-0 overflow-hidden"
        aria-describedby={undefined}
      >
        <div className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle className="font-heading text-lg">
            Share Your {subjectNoun === "page" ? "Page" : "Video"} Experience
          </DialogTitle>
          {/* Video validation: the library card title + the real YouTube
              title so the member can confirm which video they're reviewing. */}
          <div className="mt-2 space-y-0.5">
            <p className="text-sm font-medium text-foreground truncate">
              {videoName}
            </p>
            {ytTitle && (
              <p className="text-xs text-muted-foreground truncate">
                {ytTitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {!loaded ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading…
            </div>
          ) : (
            <div className="rounded-xl border border-border p-4 space-y-3">
              <Textarea
                value={draftComment}
                onChange={(e) =>
                  setDraftComment(e.target.value.slice(0, MAX_CHARS))
                }
                placeholder={`Share your experience with this ${subjectNoun}…`}
                rows={5}
                maxLength={MAX_CHARS}
                className="resize-none text-sm"
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {draftComment.length}/{MAX_CHARS}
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
                    disabled={submitting || !draftComment.trim()}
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
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
