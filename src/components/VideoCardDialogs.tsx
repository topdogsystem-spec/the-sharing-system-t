import type { RefObject } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogTitle,
  DialogHeader,
  DialogDescription,
} from "@/components/ui/dialog";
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
import { ShareDialog } from "@/components/ShareDialog";
import type { VideoItem, Category } from "@/components/videoCategories";
import type { ShareDialogState } from "@/hooks/useVideoShareLink";

type Props = {
  item: VideoItem;
  category: Category;
  showAffiliatePrompt: boolean;
  onAffiliatePromptChange: (open: boolean) => void;
  showUnsavePrompt: boolean;
  onUnsavePromptChange: (open: boolean) => void;
  onConfirmUnsave: () => void;
  showFullscreen: boolean;
  onFullscreenChange: (open: boolean) => void;
  fullscreenIframeRef: RefObject<HTMLIFrameElement | null>;
  shareDialog: ShareDialogState;
  onShareDialogChange: (next: ShareDialogState) => void;
};

/**
 * The four overlays a video card can open: the "add your rep ID" prompt, the
 * unsave-favorite confirmation, the full-viewport mobile player, and the
 * YouTube-style share dialog. Split out of VideoCard so the card module stays
 * focused on the thumbnail + action footer.
 */
export const VideoCardDialogs = ({
  item,
  category,
  showAffiliatePrompt,
  onAffiliatePromptChange,
  showUnsavePrompt,
  onUnsavePromptChange,
  onConfirmUnsave,
  showFullscreen,
  onFullscreenChange,
  fullscreenIframeRef,
  shareDialog,
  onShareDialogChange,
}: Props) => {
  return (
    <>
      <Dialog open={showAffiliatePrompt} onOpenChange={onAffiliatePromptChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add your Life's Abundance rep ID</DialogTitle>
            <DialogDescription>
              Your rep ID is added to the Buy Now links on your shared pages so
              you're credited for purchases. Add it on your profile before
              creating a Sharing Plus Link.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => onAffiliatePromptChange(false)}
            >
              Later
            </Button>
            <Button asChild>
              <Link to="/profile">Add rep ID</Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showUnsavePrompt} onOpenChange={onUnsavePromptChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from Favorites?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you'd like to unsave this video? It will be removed
              from your Favorites list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmUnsave}>
              Unsave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Full-viewport video player (mobile). Closes via the X button,
          Escape, or clicking outside — and the iframe is unmounted on
          close so playback/audio stops immediately. */}
      <Dialog open={showFullscreen} onOpenChange={onFullscreenChange}>
        <DialogContent
          className="left-0 top-0 translate-x-0 translate-y-0 flex h-screen w-screen max-h-none max-w-none flex-col items-center justify-center gap-0 rounded-none border-0 bg-black p-4 sm:p-6"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">
            {item.name || `${category.badge} — ${item.id}`}
          </DialogTitle>
          <div
            className={`relative ${
              item.isLandscape
                ? "aspect-video w-full max-w-5xl"
                : "aspect-[9/16] w-full max-w-[calc(100dvh*9/16)] max-h-[100dvh]"
            }`}
          >
            <iframe
              key={item.id}
              ref={fullscreenIframeRef}
              className="absolute inset-0 h-full w-full overflow-hidden rounded-lg"
              src={`https://www.youtube.com/embed/${item.id}?rel=0&autoplay=1&playsinline=1&modestbranding=1&enablejsapi=1`}
              title={item.name || category.badge}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            ></iframe>
          </div>
          <DialogClose
            className="absolute right-4 top-4 z-[60] flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-white/40"
            aria-label="Close video"
          >
            <X className="h-6 w-6" />
          </DialogClose>
        </DialogContent>
      </Dialog>

      {/* YouTube-style share dialog (Text / Email / Copy) for the single
          Sharing Link only. The Sharing Plus Link path is driven by the
          bundle flow (useBundleSelection) and its dialog renders at the page
          level — not here. */}
      <ShareDialog
        open={shareDialog !== null}
        onOpenChange={(v) => {
          if (!v) onShareDialogChange(null);
        }}
        url={shareDialog?.url ?? ""}
        videoName={shareDialog?.name}
      />
    </>
  );
};
