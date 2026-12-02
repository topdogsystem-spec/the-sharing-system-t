// System navigation buttons and image/media carousel above the calculator.
// Top row: pill buttons for all 6 systems (All Stage Food, Small Breed Puppy,
// Large Breed Puppy, Grain Free, Lamb & Rice, Weight Loss).
// Clicking a system button selects that system (so the calculator uses its
// pricing/nutrition) and displays that system's dedicated carousel.
// Each system can have its own varying set of slides (photos/diagrams/videos).
// Sub-navigation buttons above the carousel let users directly jump to a
// specific slide (e.g. Ingredients, Companion Supplement, Digestibility), or
// use the left/right arrows and dot indicators.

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
  const slides: CarouselMediaItem[] =
    activeSystem.slides && activeSystem.slides.length > 0
      ? activeSystem.slides
      : [{ id: "default-1", title: activeSystem.shortName, type: "image" }];

  const currentSlideIndex = Math.min(
    activeSlideBySystem[activeSystem.group] ?? 0,
    slides.length - 1,
  );

  const setSlideForCurrentSystem = useCallback(
    (slideIdx: number) => {
      setActiveSlideBySystem((prev) => ({
        ...prev,
        [activeSystem.group]: slideIdx,
      }));
    },
    [activeSystem.group],
  );

  const nextSlide = useCallback(() => {
    setSlideForCurrentSystem((currentSlideIndex + 1) % slides.length);
  }, [currentSlideIndex, slides.length, setSlideForCurrentSystem]);

  const prevSlide = useCallback(() => {
    setSlideForCurrentSystem(
      (currentSlideIndex - 1 + slides.length) % slides.length,
    );
  }, [currentSlideIndex, slides.length, setSlideForCurrentSystem]);

  return (
    <div className={`space-y-3 ${className}`}>
      {/* 1. System Selection Pill Buttons (All 6 systems) */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
        {NUTRITIONAL_SYSTEMS.map((sys, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <button
              key={sys.group}
              type="button"
              onClick={() => onSelect(idx)}
              className={`rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 shadow-sm border ${
                isSelected
                  ? "bg-white text-[#1b2e30] border-white shadow-md scale-[1.02]"
                  : "bg-white/90 text-[#333333] hover:text-black border-white/60 hover:bg-white hover:border-white"
              }`}
            >
              <span className={isSelected ? "font-bold text-[#e86c1c]" : ""}>
                {sys.shortName}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2. Slide sub-navigation pill buttons (for the active system's slides) */}
      {slides.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-1">
          {slides.map((slide, slideIdx) => {
            const isSlideActive = slideIdx === currentSlideIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setSlideForCurrentSystem(slideIdx)}
                className={`rounded-full px-3 py-1 text-[11px] sm:text-xs font-semibold transition-all duration-200 border ${
                  isSlideActive
                    ? "bg-white text-[#e86c1c] border-white shadow-sm"
                    : "bg-white/80 text-[#e86c1c]/90 hover:text-[#e86c1c] border-white/40 hover:bg-white"
                }`}
              >
                {slide.title}
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Carousel container for the active system */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/25">
        {/* Slides track */}
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${currentSlideIndex * 100}%)` }}
        >
          {slides.map((slide, sIdx) => (
            <SystemSlideView
              key={slide.id}
              system={activeSystem}
              slide={slide}
              active={sIdx === currentSlideIndex}
            />
          ))}
        </div>

        {/* Prev / Next arrows (only shown when more than 1 slide) */}
        {slides.length > 1 && (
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
              {slides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setSlideForCurrentSystem(i);
                  }}
                  aria-label={`Go to slide ${i + 1}: ${slide.title}`}
                  className={`h-2 rounded-full transition-all ${
                    i === currentSlideIndex
                      ? "w-6 bg-[#e86c1c]"
                      : "w-2 bg-white/40 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
          </>
        )}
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
      {/* Slide media container */}
      <div className="flex h-52 items-center justify-center bg-gradient-to-br from-white/5 to-white/10 sm:h-64">
        {slide.url ? (
          <img
            src={slide.url}
            alt={`${system.name} - ${slide.title}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2.5 px-4 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/15 bg-black/30 shadow-inner sm:h-24 sm:w-24">
              <ImageIcon className="h-8 w-8 text-white/40" />
            </div>
            <div>
              <p className="font-heading text-sm sm:text-base font-bold text-white">
                {slide.title}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-white/40 mt-0.5">
                {system.shortName} System Slide Placeholder
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Overlay gradient + title */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-4 sm:px-6 sm:pb-4 pointer-events-none">
        <div
          className={`transition-opacity duration-300 ${
            active ? "opacity-100" : "opacity-70"
          }`}
        >
          <p className="font-heading text-lg font-bold text-white sm:text-xl">
            {system.shortName} · {slide.title}
          </p>
          <p className="mt-0.5 text-xs text-white/70">{system.name}</p>
        </div>
      </div>
    </div>
  );
}
