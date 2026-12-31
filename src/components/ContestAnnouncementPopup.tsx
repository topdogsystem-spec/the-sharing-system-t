import { useEffect, useState } from "react";
import {
  Trophy,
  MousePointerClick,
  Eye,
  Sparkles,
  CalendarDays,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import {
  CONTEST_DATE_LABEL,
  CONTEST_NAME,
  isContestAnnouncementActive,
} from "@/lib/contest-config";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

// Announcement popup for the Holiday Sharing Contest. Shown to every signed-in
// member on each visit until they acknowledge it:
//   - "Got it"          → never shown again for that member (localStorage)
//   - "Remind me later" → hidden for the rest of the browser session
//                            (sessionStorage), so a later visit reminds them
// It cannot be dismissed by clicking outside or pressing Escape — the member
// has to pick one of the two buttons.

const gotItKey = (userId: string) => `tss:contest-popup:got-it:${userId}`;
const snoozeKey = (userId: string) => `tss:contest-popup:snooze:${userId}`;

export function ContestAnnouncementPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isContestAnnouncementActive()) return;

    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) return;
      try {
        if (window.localStorage.getItem(gotItKey(user.id))) return;
        if (window.sessionStorage.getItem(snoozeKey(user.id))) return;
      } catch {
        return;
      }
      setOpen(true);
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleGotIt = () => {
    void (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) window.localStorage.setItem(gotItKey(user.id), "1");
      } catch {
        // Storage unavailable — still close for this session.
      }
      setOpen(false);
    })();
  };

  const handleRemindLater = () => {
    void (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) window.sessionStorage.setItem(snoozeKey(user.id), "1");
      } catch {
        // Storage unavailable — still close.
      }
      setOpen(false);
    })();
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        // Hide the built-in close X (the only direct button child) so the
        // member must choose one of the two actions below.
        className="max-w-md gap-0 p-0 [&>button]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <div className="rounded-lg">
          <div className="flex items-start gap-3 border-b border-border bg-primary/5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                <Sparkles className="h-3 w-3" />
                {CONTEST_NAME}
              </span>
              <DialogTitle className="mt-1.5 font-heading text-xl font-bold leading-tight">
                Two Weeks. Two Ways to Win.
              </DialogTitle>
              <DialogDescription className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" />
                {CONTEST_DATE_LABEL}
              </DialogDescription>
            </div>
          </div>

          <div className="space-y-3 p-5">
            <p className="text-sm text-foreground">
              Share your links through the end of the contest. The member with
              the most activity in each segment wins that part of the promotion.
            </p>

            <div className="space-y-2">
              <div className="flex items-start gap-2.5 rounded-lg border border-border/60 p-3">
                <MousePointerClick className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">Most clicks</p>
                  <p className="text-xs text-muted-foreground">
                    Every <span className="font-medium">Learn More</span> and{" "}
                    <span className="font-medium">Shop Now</span> click on the
                    links you share counts toward this segment.{" "}
                    <span className="font-medium text-foreground">
                      Winner will receive a $100 Life&apos;s Abundance gift
                      certificate.
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg border border-border/60 p-3">
                <Eye className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">Most page views</p>
                  <p className="text-xs text-muted-foreground">
                    Every view of the pages you share counts toward this
                    segment.{" "}
                    <span className="font-medium text-foreground">
                      Winner will receive a $50 Life&apos;s Abundance gift
                      certificate.
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <p className="rounded-lg bg-muted px-3 py-2 text-xs font-medium text-muted-foreground">
              This promotion is open to{" "}
              <span className="font-bold text-foreground">
                Share Plus members
              </span>{" "}
              only.
            </p>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                onClick={handleRemindLater}
                className="w-full sm:w-auto"
              >
                Remind me later
              </Button>
              <Button onClick={handleGotIt} className="w-full sm:w-auto">
                Got it
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
