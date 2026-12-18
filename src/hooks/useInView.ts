import { useEffect, useRef, useState } from "react";

/**
 * One-shot "is this element near the viewport?" observer.
 *
 * Returns a ref to attach to the element plus a boolean that flips to `true`
 * the first time the element comes within `rootMargin` of the viewport and
 * stays true afterwards (so lazy-mounted content is never torn down again
 * when it scrolls back out).
 *
 * Used by the video library to defer mounting YouTube iframes and their
 * oEmbed title lookups until a card is actually about to be seen.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(
  rootMargin = "400px",
) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (inView) return;
    const el = ref.current;
    if (!el) return;
    // No IntersectionObserver (very old browser / SSR test env): mount eagerly
    // rather than never showing the video.
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView, rootMargin]);

  return { ref, inView };
}
