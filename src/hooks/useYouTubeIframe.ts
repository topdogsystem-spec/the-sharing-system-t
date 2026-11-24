// YouTube watch-depth tracking via the OFFICIAL YouTube IFrame Player API
// (window.YT). This is the documented, reliable approach.
//
// Why not postMessage? The raw postMessage protocol is fragile: the embed's
// message format is undocumented and changes, `infoDelivery`/`onStateChange`
// delivery is inconsistent across embed variants (Shorts vs regular), and
// polling commands like `getCurrentTime` are silently ignored. That approach
// failed to track completions reliably across all video types.
//
// Why not `new YT.Player(iframeEl)`? The official API, when handed an
// <iframe> element, REPLACES it with a fresh iframe that React does not own.
// On the next React re-render, React reconciles the stale virtual node and
// the player vanishes — the "videos disappear after they begin to play" bug.
//
// The fix used here: we load the YT script once globally, then create the
// player with the existing iframe element. The API attaches to it WITHOUT
// replacing it as long as the iframe already has a valid YouTube embed src
// with enablejsapi=1. We never store the player in React state (which would
// trigger a re-render); we keep it in a ref. On unmount we destroy the player
// — but critically, we do NOT remove the iframe (React owns it and will
// remove it during its own cleanup).
//
// Watch depth is reported as a fraction 0..1. We report the MAXIMUM progress
// reached (never a lower value, since seeking backward shouldn't reduce how
// much they've watched). The completion callback fires:
//   - On ENDED (state 0) with watchPct = 1.0 — a full watch.
//   - On PAUSE (state 2) with the max progress so far — a partial watch.
//   - On a backward playhead jump (Shorts auto-loop restart) with 1.0.
//   - On cleanup (unmount/navigation) with the max progress so far — so a
//     visitor who watches 60% then leaves still records 60%.
// Each fire is a distinct watch session, so re-watching the same video
// records again (the count reflects total watch sessions).

import { useEffect, useMemo, useRef } from "react";

// Minimal type for the subset of the YT API we use.
type YTPlayer = {
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  playVideo: () => void;
  pauseVideo: () => void;
  destroy: () => void;
};
type YTNamespace = {
  Player: new (
    el: HTMLIFrameElement | string,
    config: {
      events?: {
        onReady?: (e: { target: YTPlayer }) => void;
        onStateChange?: (e: { target: YTPlayer; data: number }) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

// Load the IFrame API script once, globally. Returns a promise that resolves
// with the YT namespace once it's ready.
let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise<YTNamespace>((resolve) => {
    if (typeof window === "undefined") return;
    // Already loaded?
    if (window.YT && window.YT.Player) {
      resolve(window.YT);
      return;
    }
    // Hook the global callback the script calls when ready.
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    // Inject the script if not already present.
    const existing = document.querySelector(
      'script[src*="youtube.com/iframe_api"]',
    );
    if (!existing) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }
  });
  return ytApiPromise;
}

export function useYouTubeCompletion(
  iframeRef: React.RefObject<HTMLIFrameElement | null>,
  videoId: string,
  onComplete: (watchPct: number) => void,
  enabled = true,
  onPlaying?: () => void,
  _autoPlay = false,
) {
  const callbackRef = useRef(onComplete);
  callbackRef.current = onComplete;
  const playingRef = useRef(onPlaying);
  playingRef.current = onPlaying;
  // Expose a stable play() handle so a tap-to-play overlay can start the
  // video without the caller needing direct access to the YT player.
  const playerRef = useRef<YTPlayer | null>(null);
  const playRef = useRef<() => void>(() => {});
  playRef.current = () => {
    try {
      playerRef.current?.playVideo();
    } catch {
      /* not ready */
    }
  };
  const play = useMemo(() => () => playRef.current(), []);
  const pauseRef = useRef<() => void>(() => {});
  pauseRef.current = () => {
    try {
      playerRef.current?.pauseVideo();
    } catch {
      /* not ready */
    }
  };
  const pause = useMemo(() => () => pauseRef.current(), []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let player: YTPlayer | null = null;
    let playingFired = false;
    let maxProgress = 0; // highest fraction of the video reached (0..1)
    let duration = 0;
    let lastTime = -1;
    let lastReportedPct = 0;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    // Report watch progress.
    const report = (pct: number, force = false) => {
      if (cancelled) return;
      const clamped = Math.max(0, Math.min(1, pct));
      if (clamped <= 0) return; // nothing watched yet
      const rounded = Math.round(clamped * 100) / 100;
      if (!force && rounded <= lastReportedPct) return;
      lastReportedPct = Math.max(lastReportedPct, rounded);
      callbackRef.current(rounded);
    };

    let active = false;
    const start = () => {
      if (cancelled || active) return;
      const iframe = iframeRef.current;
      if (!iframe) return;
      active = true;

      loadYouTubeApi().then((YT) => {
        if (cancelled || !iframeRef.current) return;
        try {
          player = new YT.Player(iframe, {
            events: {
              onReady: (e) => {
                if (cancelled) return;
                playerRef.current = player;
                try {
                  duration = e.target.getDuration() || 0;
                } catch {
                  /* not ready */
                }
              },
              onStateChange: (e) => {
                if (cancelled) return;
                const state = e.data;
                try {
                  if (!duration) duration = e.target.getDuration() || 0;
                } catch {
                  /* ignore */
                }
                // 1 = PLAYING
                if (state === 1 && !playingFired) {
                  playingFired = true;
                  playingRef.current?.();
                }
                // 0 = ENDED — full watch.
                if (state === 0) {
                  maxProgress = 1;
                  report(1, true);
                }
                // 2 = PAUSED — report the deepest point reached so far.
                if (state === 2) {
                  report(maxProgress);
                }
              },
            },
          });

          // Poll current time so we capture watch depth even if the visitor
          // pauses or leaves without the video ending. This also catches
          // Shorts (which auto-loop and never fire ENDED) via backward jump.
          pollTimer = setInterval(() => {
            if (cancelled || !player) return;
            try {
              if (!duration) duration = player.getDuration() || 0;
              const t = player.getCurrentTime();
              if (typeof t !== "number") return;

              // Backward jump (Shorts auto-loop restart) => watched the whole thing once.
              // Require that the video was actually near the end (lastTime > 2) and
              // jumped back to the start (t < 1) to avoid false triggers.
              if (lastTime > 2 && t < 1) {
                maxProgress = 1;
                report(1, true);
                lastTime = t;
                return;
              }
              lastTime = t;

              if (duration > 0 && t > 0) {
                const progress = t / duration;
                if (progress > maxProgress) {
                  maxProgress = progress;
                }
              }
            } catch {
              /* player not ready */
            }
          }, 1000);
        } catch {
          /* player creation failed */
        }
      });
    };

    // Defer slightly so the iframe is definitely in the DOM with its src.
    const startTimer = setTimeout(start, 200);

    return () => {
      clearTimeout(startTimer);
      // Report the deepest point reached BEFORE we tear down, so a partial
      // watch (visitor leaves mid-video) still records.
      report(maxProgress);
      cancelled = true;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      if (player) {
        // Do NOT call player.destroy()! The YouTube IFrame API's destroy()
        // method removes the <iframe> DOM element entirely (node.parentNode.removeChild),
        // which deletes the React-rendered iframe element from the DOM and leaves
        // an empty card behind. React owns the iframe lifecycle; we only need to
        // clear references and stop our timers/listeners.
        player = null;
      }
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, enabled]);

  return { play, pause };
}
