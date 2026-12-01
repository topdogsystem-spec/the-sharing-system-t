// Image carousel that sits above the calculator. As the slides advance
// (auto-play + manual nav), the active system changes and the calculator's
// product data (sizes, supplement containers, kcal/cup, system price) swaps
// to match. Text placeholders are used for the product images so the owner
// can drop in real photos later.

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  NUTRITIONAL_SYSTEMS,
  type NutritionalSystem,
} from "@/lib/nutritional-systems";

const AUTOPLAY_MS = 4000;

export type SystemCarouselProps = {
  activeIndex: number;
  onSelect: (index: number) => void;
};

export function SystemCarousel({ activeIndex, onSelect }: SystemCarouselProps) {
  const [hovered, setHovered] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const next = useCallback(() => {
    onSelect((activeIndex + 1) % NUTRITIONAL_SYSTEMS.length);
  }, [activeIndex, onSelect]);

  const prev = useCallback(() => {
    onSelect(
      (activeIndex - 1 + NUTRITIONAL_SYSTEMS.length) %
        NUTRITIONAL_SYSTEMS.length,
    );
  }, [activeIndex, onSelect]);

  useEffect(() => {
    if (hovered) return;
    timer.current = setTimeout(next, AUTOPLAY_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [activeIndex, hovered, next]);

  const active = NUTRITIONAL_SYSTEMS[activeIndex];

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/25"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Slides track */}
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {NUTRITIONAL_SYSTEMS.map((sys) => (
          <SystemSlide
            key={sys.group}
            sys={sys}
            active={sys.group === active.group}
          />
        ))}
      </div>

      {/* Prev / Next arrows */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          prev();
        }}
        className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-all hover:bg-white/20 active:scale-90"
        aria-label="Previous system"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          next();
        }}
        className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-all hover:bg-white/20 active:scale-90"
        aria-label="Next system"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      {/* Dots */}
      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2">
        {NUTRITIONAL_SYSTEMS.map((sys, i) => (
          <button
            key={sys.group}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onSelect(i);
            }}
            aria-label={`Go to ${sys.shortName}`}
            className={`h-2 rounded-full transition-all ${
              i === activeIndex
                ? "w-6 bg-[#e86c1c]"
                : "w-2 bg-white/40 hover:bg-white/60"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function SystemSlide({
  sys,
  active,
}: {
  sys: NutritionalSystem;
  active: boolean;
}) {
  return (
    <div className="relative w-full shrink-0">
      {/* Image placeholder — owner replaces with real product photo */}
      <div className="flex h-48 items-center justify-center bg-gradient-to-br from-white/5 to-white/10 sm:h-56">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-white/15 bg-black/30 sm:h-24 sm:w-24">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
              {sys.shortName}
            </span>
          </div>
          <p className="text-[10px] uppercase tracking-wider text-white/30">
            Product image placeholder
          </p>
        </div>
      </div>

      {/* Overlay gradient + system name */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-4 sm:px-6 sm:pb-5">
        <div
          className={`transition-opacity duration-300 ${
            active ? "opacity-100" : "opacity-70"
          }`}
        >
          <p className="font-heading text-lg font-bold text-white sm:text-xl">
            {sys.shortName}
          </p>
          <p className="mt-0.5 text-xs text-white/60">{sys.name}</p>
        </div>
      </div>
    </div>
  );
}
