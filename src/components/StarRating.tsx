import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type StarPickerProps = {
  value: number;
  onChange: (value: number) => void;
  size?: number;
  className?: string;
};

/**
 * Accessible 1–5 star rating picker. Hovering previews the rating; clicking
 * commits it. Keyboard: focus the group and use Arrow keys / digits 1–5.
 */
export const StarPicker = ({
  value,
  onChange,
  size = 24,
  className,
}: StarPickerProps) => {
  const [hover, setHover] = useState<number | null>(null);
  const display = hover ?? value;

  return (
    <div
      className={cn("inline-flex items-center gap-1", className)}
      role="radiogroup"
      aria-label="Star rating"
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= display;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === value}
            aria-label={`${star} star${star > 1 ? "s" : ""}`}
            className="rounded-full p-0.5 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
            style={{ width: size + 8, height: size + 8 }}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(null)}
            onClick={() => onChange(star)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                e.preventDefault();
                const next = Math.min(5, value + 1);
                onChange(next);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                const next = Math.max(1, value - 1);
                onChange(next);
              } else if (/^[1-5]$/.test(e.key)) {
                e.preventDefault();
                onChange(Number(e.key));
              }
            }}
          >
            <Star
              width={size}
              height={size}
              className={cn(
                filled
                  ? "fill-amber-400 text-amber-400"
                  : "fill-transparent text-muted-foreground/40",
              )}
            />
          </button>
        );
      })}
    </div>
  );
};

type StarDisplayProps = {
  value: number;
  size?: number;
  className?: string;
};

/** Read-only stars for showing an average or a single review's rating. */
export const StarDisplay = ({
  value,
  size = 16,
  className,
}: StarDisplayProps) => {
  const rounded = Math.round(value);
  return (
    <div
      className={cn("inline-flex items-center gap-0.5", className)}
      aria-label={`${value.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          width={size}
          height={size}
          className={cn(
            star <= rounded
              ? "fill-amber-400 text-amber-400"
              : "fill-transparent text-muted-foreground/30",
          )}
        />
      ))}
    </div>
  );
};
