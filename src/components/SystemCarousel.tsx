// System image/media carousel above the calculator, with system-selection
// pill buttons rendered BELOW the carousel (between it and the calculator).
// Clicking a system button selects that system (so the calculator uses its
// pricing/nutrition) and displays that system's dedicated carousel.
// Each system can have its own varying set of slides (photos/diagrams/videos).
//
// Both levels of navigation — system-to-system and slide-to-slide — use the
// same horizontal slide transition (translateX on a flex track) so the motion
// feels consistent and smooth.

import { useCallback, useState } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import {
  NUTRITIONAL_SYSTEMS,
  type NutritionalSystem,
  type CarouselMediaItem,
} from "@/lib/nutritional-systems";

export type SystemCarouselProps = {
  activeIndex: number;
  onSelect: (index: number) => void;
  className?: string;
};

export function SystemCarousel({
  activeIndex,
  onSelect,
  className = "",
}: SystemCarouselProps) {
  // Each system tracks its own active slide index so flipping between systems
  // remembers or resets cleanly.
  const [activeSlideBySystem, setActiveSlideBySystem] = useState<
    Record<string, number>
  >({});

  const activeSystem =
    NUTRITIONAL_SYSTEMS[activeIndex] || NUTRITIONAL_SYSTEMS[0];

  const setSlideForSystem = useCallback((group: string, slideIdx: number) => {
    setActiveSlideBySystem((prev) => ({ ...prev, [group]: slideIdx }));
  }, []);

  const nextSlide = useCallback(() => {
    const slides =
      activeSystem.slides && activeSystem.slides.length > 0
        ? activeSystem.slides
        : [
            {
              id: "default-1",
              title: activeSystem.shortName,
              type: "image" as const,
            },
          ];
    const cur = activeSlideBySystem[activeSystem.group] ?? 0;
    setSlideForSystem(activeSystem.group, (cur + 1) % slides.length);
  }, [activeSystem, activeSlideBySystem, setSlideForSystem]);

  const prevSlide = useCallback(() => {
    const slides =
      activeSystem.slides && activeSystem.slides.length > 0
        ? activeSystem.slides
        : [
            {
              id: "default-1",
              title: activeSystem.shortName,
              type: "image" as const,
            },
          ];
    const cur = activeSlideBySystem[activeSystem.group] ?? 0;
    setSlideForSystem(
      activeSystem.group,
      (cur - 1 + slides.length) % slides.length,
    );
  }, [activeSystem, activeSlideBySystem, setSlideForSystem]);

  return (
    <div className={`space-y-3 ${className}`}>
      {/* 1. Carousel container — outer track slides between systems,
          inner track slides between a system's own slides. Both use the
          same translateX transition for consistent, smooth motion. */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/25">
        {/* Outer track: one panel per system, slides horizontally on system change */}
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {NUTRITIONAL_SYSTEMS.map((system) => {
            const slides: CarouselMediaItem[] =
              system.slides && system.slides.length > 0
                ? system.slides
                : [{ id: "default-1", title: system.shortName, type: "image" }];
            const slideIdx = Math.min(
              activeSlideBySystem[system.group] ?? 0,
              slides.length - 1,
            );
            const isActive = system.group === activeSystem.group;

            return (
              <div key={system.group} className="w-full shrink-0">
                {/* Inner track: this system's slides, slides horizontally on slide change */}
                <div
                  className="flex transition-transform duration-500 ease-out"
                  style={{ transform: `translateX(-${slideIdx * 100}%)` }}
                >
                  {slides.map((slide) => (
                    <SystemSlideView
                      key={slide.id}
                      system={system}
                      slide={slide}
                      active={isActive}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Prev / Next arrows (only shown when more than 1 slide) */}
        {activeSystem.slides && activeSystem.slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                prevSlide();
              }}
              className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition-all hover:bg-black/60 active:scale-90"
              aria-label="Previous slide"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                nextSlide();
              }}
              className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition-all hover:bg-black/60 active:scale-90"
              aria-label="Next slide"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Dots */}
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2">
              {activeSystem.slides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setSlideForSystem(activeSystem.group, i);
                  }}
                  aria-label={`Go to slide ${i + 1}: ${slide.title}`}
                  className={`h-2 rounded-full transition-all ${
                    i === (activeSlideBySystem[activeSystem.group] ?? 0)
                      ? "w-6 bg-[#e86c1c]"
                      : "w-2 bg-white/40 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* 2. System Selection Pill Buttons (All 6 systems) — below the carousel */}
      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-nowrap sm:items-center sm:justify-center sm:gap-2.5">
        {NUTRITIONAL_SYSTEMS.map((sys, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <button
              key={sys.group}
              type="button"
              onClick={() => {
                // Always start at the first slide when switching systems.
                setSlideForSystem(sys.group, 0);
                onSelect(idx);
              }}
              className={`rounded-full px-3 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 shadow-sm border ${
                isSelected
                  ? "bg-[#e86c1c] text-white border-[#e86c1c] shadow-md scale-[1.02]"
                  : "bg-white/90 text-[#e86c1c] hover:bg-white border-white/60 hover:border-[#e86c1c]/40"
              }`}
            >
              {sys.shortName}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SystemSlideView({
  system,
  slide,
  active,
}: {
  system: NutritionalSystem;
  slide: CarouselMediaItem;
  active: boolean;
}) {
  return (
    <div className="relative w-full shrink-0">
      {/* Slide media container — sizes to the image on mobile, fixed on desktop */}
      <div className="flex w-full items-center justify-center bg-white/95 p-2 sm:h-96">
        {slide.url ? (
          <img
            src={slide.url}
            alt={`${system.name} - ${slide.title}`}
            className="h-auto w-full object-contain drop-shadow-sm sm:h-full sm:max-h-92"
          />
        ) : (
          <div className="flex h-72 w-full flex-col items-center justify-center gap-2.5 px-4 text-center sm:h-full">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-black/10 bg-black/5 shadow-inner sm:h-24 sm:w-24">
              <ImageIcon className="h-8 w-8 text-[#1b2e30]/40" />
            </div>
            <div>
              <p className="font-heading text-sm sm:text-base font-bold text-[#1b2e30]">
                {slide.title}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-[#1b2e30]/50 mt-0.5">
                {system.shortName} System Slide Placeholder
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
