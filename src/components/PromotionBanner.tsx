import { useState, useEffect } from "react";
import { Gift } from "lucide-react";
import { PROMOTION_END, isPromotionWindowActive } from "@/lib/promotion-config";
import { getAllDistinctVideoIds } from "@/components/videoCategories";

// Fixed horizontal sub-header shown beneath the site header during the 7-day
// promotion window. Announces the offer, shows a live countdown to the end of
// the window, and a watched-videos progress meter. It hides itself once the
// window closes OR the member has watched every video in the library —
// whichever comes first.
//
// `watched` is the member's watched-video id set (from useWatchedVideos) so the
// progress meter reflects their real progress across the whole library.

const pad = (n: number) => n.toString().padStart(2, "0");

type TimeLeft = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

const computeTimeLeft = (): TimeLeft => {
  const diff = new Date(PROMOTION_END).getTime() - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { days, hours, minutes, seconds };
};

export const PromotionBanner = ({
  watched,
  claimed,
}: {
  watched: Set<string>;
  // True once the member has already claimed the 30-day promotion. Once
  // claimed, the banner stays hidden even if they later uncheck a watched
  // video — the free access was earned and the banner should not reappear.
  claimed?: boolean;
}) => {
  const [active, setActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() => computeTimeLeft());

  const allIds = getAllDistinctVideoIds();
  const total = allIds.length;
  const watchedCount = allIds.filter((id) => watched.has(id)).length;
  const allWatched = total > 0 && watchedCount >= total;
  const pct = total > 0 ? Math.round((watchedCount / total) * 100) : 0;

  // Re-check the window and tick the countdown every second.
  useEffect(() => {
    if (!isPromotionWindowActive()) {
      setActive(false);
      return;
    }
    setActive(true);
    setTimeLeft(computeTimeLeft());
    const id = window.setInterval(() => {
      if (!isPromotionWindowActive()) {
        setActive(false);
        window.clearInterval(id);
        return;
      }
      setTimeLeft(computeTimeLeft());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Hide once the window closes, all videos are watched, or the member has
  // already claimed the promotion (they earned it — don't re-show the
  // "watch all to earn" banner even if they later uncheck a video).
  if (!active || allWatched || claimed) return null;

  return (
    <div className="fixed left-0 right-0 top-16 z-40 bg-primary text-primary-foreground shadow-md">
      <div className="mx-auto max-w-7xl px-4 py-2">
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-center sm:gap-6">
          {/* Announcement */}
          <div className="flex items-center gap-2 text-center sm:text-left">
            <Gift className="hidden h-4 w-4 shrink-0 opacity-90 sm:block" />
            <p className="text-xs font-medium leading-snug sm:text-sm">
              <span className="font-bold">Promotion:</span> Watch every video in
              the library and get{" "}
              <span className="font-bold underline decoration-2 underline-offset-2">
                Sharing Plus FREE for 30 days
              </span>
            </p>
          </div>

          {/* Countdown */}
          <div className="flex items-center gap-1.5 text-xs sm:ml-auto">
            <span className="hidden font-medium opacity-80 sm:inline">
              Ends in
            </span>
            <div className="flex items-center gap-1 font-mono font-semibold tabular-nums">
              {timeLeft.days > 0 && (
                <span className="rounded bg-primary-foreground/20 px-1.5 py-0.5">
                  {timeLeft.days}d
                </span>
              )}
              <span className="rounded bg-primary-foreground/20 px-1.5 py-0.5">
                {pad(timeLeft.hours)}
              </span>
              <span className="opacity-60">:</span>
              <span className="rounded bg-primary-foreground/20 px-1.5 py-0.5">
                {pad(timeLeft.minutes)}
              </span>
              <span className="opacity-60">:</span>
              <span className="rounded bg-primary-foreground/20 px-1.5 py-0.5">
                {pad(timeLeft.seconds)}
              </span>
            </div>
          </div>

          {/* Progress meter */}
          <div className="flex w-full items-center gap-2 sm:w-48">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-primary-foreground/20">
              <div
                className="h-full rounded-full bg-primary-foreground transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="shrink-0 text-xs font-semibold tabular-nums">
              {watchedCount}/{total}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
