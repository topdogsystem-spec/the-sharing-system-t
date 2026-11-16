import { useState, useEffect } from "react";
import { X, Gift } from "lucide-react";
import { isPromotionWindowActive } from "@/lib/promotion-config";

// Dismissable promotion banner shown on the home page during the active
// window. Tells members they can unlock 30 days of Share Plus by watching
// every video in the library. Dismissal is per-session so it reappears on
// the next visit (but not repeatedly within the same session).
const DISMISS_KEY = "promotion-banner-dismissed-v1";

export const PromotionBanner = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isPromotionWindowActive()) return;
    try {
      if (!sessionStorage.getItem(DISMISS_KEY)) setVisible(true);
    } catch {
      // Storage may be unavailable (private mode) — show anyway.
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage errors.
    }
  };

  return (
    <div className="bg-primary text-primary-foreground">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="flex items-center gap-3 py-2.5">
          <Gift className="w-4 h-4 shrink-0 opacity-90" />
          <p className="flex-1 text-center text-sm md:text-base font-medium">
            <span className="font-bold">Limited Time:</span> Watch every video
            in the library to unlock{" "}
            <span className="font-bold underline decoration-2 underline-offset-2">
              30 days of Share Plus — FREE
            </span>
            !
          </p>
          <button
            onClick={dismiss}
            className="shrink-0 rounded-full p-1 hover:bg-primary-foreground/20 transition-colors"
            aria-label="Dismiss promotion"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
