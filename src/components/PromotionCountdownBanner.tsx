import { useEffect, useState } from "react";
import { Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

// Countdown banner shown at the top of the My Share Stats page for members
// who earned the 30-day free Share Plus promotion. Shows the days remaining
// in their free window and urges them to upgrade before the free period ends
// so they don't lose their stats. Once the 30 days are up, switches to a
// grace-period warning (3 days left to upgrade before stats are purged).
//
// `onUpgrade` mounts the checkout block on the stats page.
export const PromotionCountdownBanner = ({
  daysLeft,
  graceActive,
  graceDaysLeft,
  onUpgrade,
}: {
  daysLeft: number;
  graceActive: boolean;
  graceDaysLeft: number;
  onUpgrade: () => void;
}) => {
  // Live countdown (hours:minutes:seconds) to the end of the current window.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Compute the target timestamp from the days left (approximate, counts down
  // from the current moment). This is a visual aid; the authoritative expiry
  // is the server-side expires_at / purge_at.
  const secondsLeft = Math.max(
    0,
    daysLeft * 86400 - Math.floor((now % 86400000) / 1000),
  );
  const hh = Math.floor((secondsLeft % 86400) / 3600);
  const mm = Math.floor((secondsLeft % 3600) / 60);
  const ss = secondsLeft % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");

  if (graceActive) {
    return (
      <div className="mb-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-destructive/15 text-destructive">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="font-heading text-sm font-bold text-destructive">
              Your free Share Plus period has ended
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              You have{" "}
              <span className="font-semibold text-foreground">
                {graceDaysLeft} {graceDaysLeft === 1 ? "day" : "days"}
              </span>{" "}
              left to upgrade before your free-period share stats are deleted.
              Upgrade now to keep all your data.
            </p>
          </div>
          <Button onClick={onUpgrade} className="shrink-0">
            Upgrade to Share Plus
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-6 rounded-xl border border-primary/40 bg-gradient-to-r from-primary/10 to-primary/5 p-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Clock className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="font-heading text-sm font-bold text-primary">
            Free Share Plus — {daysLeft} {daysLeft === 1 ? "day" : "days"} left
            <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
              {pad(hh)}:{pad(mm)}:{pad(ss)}
            </span>
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            You earned 30 days of Share Plus for free. Upgrade before the free
            period ends so you don't lose access to your stats and the Sharing
            Plus Link button.
          </p>
        </div>
        <Button onClick={onUpgrade} className="shrink-0">
          Upgrade to Share Plus
        </Button>
      </div>
    </div>
  );
};
