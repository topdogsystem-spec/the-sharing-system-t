import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Heart } from "lucide-react";
import type { VideoItem, Category } from "@/components/videoCategories";
import { findVideoNum } from "@/components/videoCategories";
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

export const VideoCard = ({
  item,
  category,
  toast,
  isFavorite,
  onToggleFavorite,
}: {
  item: VideoItem;
  category: Category;
  toast: any;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}) => {
  const [isInteractive, setIsInteractive] = useState(false);
  const [showUnsavePrompt, setShowUnsavePrompt] = useState(false);

  // Stable library ID for this placement. Favorited videos are stored without
  // `num`, so fall back to a lookup by category + YouTube id.
  const num = item.num ?? findVideoNum(category.badge, item.id);

  const handleFavoriteClick = () => {
    if (isFavorite) {
      // Ask for confirmation before unsaving
      setShowUnsavePrompt(true);
    } else {
      onToggleFavorite();
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 md:gap-4 p-1 h-full justify-center">
      <div
        data-video-thumb
        className={`w-full ${item.isLandscape ? "aspect-video" : "aspect-[9/16]"} rounded-2xl overflow-hidden shadow-lg border border-border/50 bg-muted relative`}
        onMouseLeave={() => setIsInteractive(false)}
      >
        {!isInteractive && (
          <div
            className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
            onClick={() => setIsInteractive(true)}
          />
        )}
        <iframe
          className="absolute inset-0 w-full h-full"
          src={`https://www.youtube.com/embed/${item.id}?rel=0`}
          title={category.badge}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        ></iframe>
      </div>
      {num != null && (
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground/70">
          #{num}
        </span>
      )}
      <h3 className="text-primary font-heading font-semibold text-center text-sm">
        {item.name || `${category.badge} — ${item.id}`}
      </h3>
      <Button
        variant={isFavorite ? "youtube" : "outline"}
        size="sm"
        className="w-full text-xs rounded-full"
        onClick={handleFavoriteClick}
      >
        <Heart className={`w-3 h-3 mr-2 ${isFavorite ? "fill-current" : ""}`} />
        {isFavorite ? "Saved Favorite" : "Favorite"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="w-full text-xs rounded-full"
        onClick={async () => {
          const textToCopy = item.isLandscape
            ? `https://youtu.be/${item.id}`
            : `https://youtube.com/shorts/${item.id}`;
          let success = false;
          try {
            if (navigator?.clipboard?.writeText) {
              await navigator.clipboard.writeText(textToCopy);
              success = true;
            } else {
              throw new Error("Clipboard API not available");
            }
          } catch (err) {
            try {
              const textArea = document.createElement("textarea");
              textArea.value = textToCopy;
              textArea.style.position = "fixed";
              textArea.style.left = "-999999px";
              textArea.style.top = "-999999px";
              document.body.appendChild(textArea);
              textArea.focus();
              textArea.select();
              success = document.execCommand("copy");
              textArea.remove();
            } catch (fallbackErr) {
              console.error("Fallback copy failed", fallbackErr);
            }
          }

          if (success) {
            toast({
              title: "Link copied!",
              description: "The video link has been copied to your clipboard.",
            });
          } else {
            toast({
              title: "Copy failed",
              description: "Please copy the link manually.",
              variant: "destructive",
            });
          }
        }}
      >
        <Copy className="w-3 h-3 mr-2" />
        Copy Link
      </Button>

      <AlertDialog open={showUnsavePrompt} onOpenChange={setShowUnsavePrompt}>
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
            <AlertDialogAction
              onClick={() => {
                onToggleFavorite();
                setShowUnsavePrompt(false);
              }}
            >
              Unsave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export type { VideoItem, Category };
