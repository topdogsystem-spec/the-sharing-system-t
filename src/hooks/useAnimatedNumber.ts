import { useEffect, useRef, useState } from "react";

/**
 * Smoothly counts a numeric value from its previous value to the new one.
 * Respects prefers-reduced-motion (snaps instantly instead of animating).
 */
export function useAnimatedNumber(value: number, duration = 550): number {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const from = fromRef.current;
    const to = Number.isFinite(value) ? value : 0;

    if (prefersReduced || from === to) {
      fromRef.current = to;
      setDisplay(to);
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        fromRef.current = to;
        setDisplay(to);
      }
    };
    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      fromRef.current = to;
    };
  }, [value, duration]);

  return display;
}

/**
 * Returns true briefly whenever `value` changes, so a caller can play a
 * short "pop" transition on the element that displays it.
 */
export function useValuePulse(value: number, holdMs = 450): boolean {
  const [pulsing, setPulsing] = useState(false);
  const firstRun = useRef(true);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    setPulsing(true);
    const timer = setTimeout(() => setPulsing(false), holdMs);
    return () => clearTimeout(timer);
  }, [value, holdMs]);

  return pulsing;
}
