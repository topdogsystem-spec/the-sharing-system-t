import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Gift, Sparkles } from "lucide-react";

// Congratulations dialog shown when a member auto-claims the 30-day Share Plus
// promotion by watching every video in the library.
export const PromotionClaimedDialog = ({
  result,
  onClose,
}: {
  result: {
    granted: boolean;
    expiresAt: string | null;
    reason?: string;
  } | null;
  onClose: () => void;
}) => {
  if (!result) return null;
  return (
    <Dialog open={!!result} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-primary">
            {result.granted ? (
              <>
                <Gift className="w-5 h-5" />
                You've unlocked Share Plus!
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Almost there!
              </>
            )}
          </DialogTitle>
        </DialogHeader>
        {result.granted ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Congratulations! You watched every video in the library, so you've
              earned{" "}
              <span className="font-semibold text-foreground">
                30 days of Share Plus — FREE
              </span>
              .
            </p>
            <p className="text-sm text-muted-foreground">
              You now have full access to the Sharing Plus Link button and the
              My Sharing Stats dashboard. After 30 days you'll revert to a
              standard member — but you can subscribe anytime to keep the
              features.
            </p>
            <div className="flex justify-end pt-2">
              <Button onClick={onClose}>Start sharing</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {result.reason === "not_all_watched"
                ? "You haven't watched every video in the library yet. Keep going — watch them all to unlock 30 days of Share Plus for free!"
                : "The promotional window has ended, but you can still subscribe to Share Plus anytime."}
            </p>
            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
