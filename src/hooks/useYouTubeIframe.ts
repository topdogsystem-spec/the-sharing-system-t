// YouTube completion tracking via the OFFICIAL YouTube IFrame Player API.
//
// This is the documented, supported way to observe a YouTube embed's playback
// state. We load the IFrame API script once (globally), then attach a
// `YT.Player` to the EXISTING <iframe> element (passing the element directly
// reuses it — it is NOT replaced, so React keeps full ownership of the node).
//
// Completion is detected three ways (the first to fire wins):
//   1. onStateChange === 0 (ENDED) — normal videos.
//   2. Playhead reaches duration − 0.5s — polled via getCurrentTime/getDuration.
//   3. Playhead jumps backward (lastTime > 1 → current < lastTime − 1) — the
//      auto-loop restart of YouTube Shorts, which never fires ENDED.
//
// The polling fallback (strategies 2 + 3) is essential for Shorts, which are
// short and auto-loop without emitting an ENDED event. The official API's
// getCurrentTime()/getDuration() are reliable, unlike the fragile postMessage
// approach that silently dropped completion events.

import { useEffect, useRef } from "react";

// Minimal self-contained typings for the subset of the YouTube IFrame Player
// API we use. We intentionally do NOT depend on @types/youtube (not installed)
// so this compiles standalone.
type YTPlayer = {
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
};
type YTPlayerEvent = { target: YTPlayer; data: number };
type YTPlayerOptions = {
  events?: {
    onReady?: (e: YTPlayerEvent) => void;
    onStateChange?: (e: YTPlayerEvent) => void;
  };
};
type YTConstructor = new (
  el: HTMLIFrameElement | string,
  opts: YTPlayerOptions,
) => YTPlayer;

declare global {
  interface Window {
    YT?: { Player: YTConstructor };
    onYouTubeIframeAPIReady?: () => void;
  }
}

// Load the YouTube IFrame API script exactly once across the whole app, and
// resolve once window.YT.Player is available. Multiple callers share the same
// promise.
let apiPromise: Promise<void> | null = null;

function loadYouTubeAPI(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT && typeof window.YT.Player === "function") {
    return Promise.resolve();
  }
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<void>((resolve) => {
    // Chain onto any previously-registered ready callback.
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return apiPromise;
}

/**
 * Track when a YouTube video is watched to the end, via the official IFrame
 * Player API.
 *
 * @param iframeRef   Ref to the <iframe> (must have enablejsapi=1 in src)
 * @param videoId     YouTube video id (re-attaches when it changes)
 * @param onComplete  Fires once when the video reaches the end
 * @param enabled     Only track when true (e.g. active carousel slide)
 * @param onPlaying   Fires once when playback actually starts (state PLAYING)
 * @param _autoPlay   Unused — kept for API compatibility with callers.
 */
export function useYouTubeCompletion(
  iframeRef: React.RefObject<HTMLIFrameElement | null>,
  videoId: string,
  onComplete: () => void,
  enabled = true,
  onPlaying?: () => void,
  _autoPlay = false,
) {
  const callbackRef = useRef(onComplete);
  callbackRef.current = onComplete;
  const playingRef = useRef(onPlaying);
  playingRef.current = onPlaying;

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let player: YTPlayer | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let fired = false;
    let playingFired = false;
    let lastTime = -1;
    let duration = 0;

    const fireCompletion = () => {
      if (fired) return;
      fired = true;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      callbackRef.current();
    };

    const start = () => {
      if (cancelled) return;
      const iframe = iframeRef.current;
      if (!iframe || !window.YT || typeof window.YT.Player !== "function")
        return;

      try {
        player = new window.YT.Player(iframe, {
          events: {
            onReady: (e: YTPlayerEvent) => {
              try {
                duration = e.target.getDuration() || 0;
              } catch {
                /* not ready yet */
              }
            },
            onStateChange: (e: YTPlayerEvent) => {
              const state = e.data;
              // 1 = PLAYING
              if (state === 1 && !playingFired) {
                playingFired = true;
                playingRef.current?.();
              }
              // 0 = ENDED
              if (state === 0) {
                fireCompletion();
              }
            },
          },
        });
      } catch {
        // Player construction can throw if the iframe was removed mid-attach.
        return;
      }

      // Poll the playhead + duration. This is the reliable fallback for
      // YouTube Shorts, which auto-loop and never fire ENDED.
      pollTimer = setInterval(() => {
        if (fired || !player) return;
        try {
          const t = player.getCurrentTime();
          if (!duration) duration = player.getDuration() || 0;
          // Strategy 3: playhead jumped backward (Shorts auto-loop restart).
          if (lastTime > 1 && t < lastTime - 1) {
            fireCompletion();
            return;
          }
          lastTime = t;
          // Strategy 2: playhead reached the duration.
          if (duration > 0 && t > 0 && t >= duration - 0.5) {
            fireCompletion();
          }
        } catch {
          // Player not ready or gone — ignore this tick.
        }
      }, 500);
    };

    loadYouTubeAPI().then(() => {
      if (cancelled) return;
      // The iframe may not be committed to the DOM on the very first tick
      // (e.g. a carousel slide that just became active). Retry briefly.
      if (iframeRef.current && window.YT?.Player) {
        start();
      } else {
        const retry = setInterval(() => {
          if (cancelled) {
            clearInterval(retry);
            return;
          }
          if (iframeRef.current && window.YT?.Player) {
            clearInterval(retry);
            start();
          }
        }, 100);
        // Give up the retry after 5s.
        setTimeout(() => clearInterval(retry), 5000);
      }
    });

    return () => {
      cancelled = true;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      try {
        player?.destroy();
      } catch {
        /* ignore */
      }
      player = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, enabled]);
}
