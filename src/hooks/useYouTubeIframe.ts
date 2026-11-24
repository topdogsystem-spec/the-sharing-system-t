// YouTube IFrame Player API hook for non-invasive completion tracking.
//
// The API attaches to an EXISTING <iframe> (the iframe's src must include
// enablejsapi=1) and listens for player state changes. It does NOT replace
// or reload the iframe, so there is zero visual change to the viewing
// experience — we only gain the ability to detect when a video ends.
//
// On the ENDED state (the viewer reached the end of the video) the
// `onComplete` callback fires once per mount.

import { useEffect, useRef } from "react";

// Minimal typing for the YouTube IFrame API global.
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

// Singleton promise so the IFrame API script is loaded exactly once.
let apiPromise: Promise<any> | null = null;

function loadYouTubeAPI(): Promise<any> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("no window"));
  }
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve) => {
    // The API calls this global when it finishes loading.
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }
  });
  return apiPromise;
}

/**
 * Attach YouTube IFrame API state-change tracking to an existing iframe.
 *
 * @param iframeRef   Ref to the <iframe> element (must have enablejsapi=1 in src)
 * @param videoId     YouTube video id (re-attaches when it changes)
 * @param onComplete  Fires once when the video reaches the end (state 0)
 * @param enabled     Only attach when true (e.g. when interactive / dialog open)
 * @param onPlaying   Fires once when the video actually starts playing (state 1).
 *                    Used to gate the "Watched" checkbox on real playback rather
 *                    than a mere click, so members can't pre-check without watching.
 * @param autoPlay    When true, calls player.playVideo() on ready so the video
 *                    starts automatically after the API takes over the iframe.
 *                    Use this instead of autoplay=1 in the iframe src — the API
 *                    replaces the iframe on attach, which can reset an autoplay=1
 *                    player and break completion tracking.
 */
export function useYouTubeCompletion(
  iframeRef: React.RefObject<HTMLIFrameElement | null>,
  videoId: string,
  onComplete: () => void,
  enabled = true,
  onPlaying?: () => void,
  autoPlay = false,
) {
  // Keep the latest callbacks without re-triggering the effect.
  const callbackRef = useRef(onComplete);
  callbackRef.current = onComplete;
  const playingRef = useRef(onPlaying);
  playingRef.current = onPlaying;
  const autoPlayRef = useRef(autoPlay);
  autoPlayRef.current = autoPlay;

  useEffect(() => {
    if (!enabled) return;
    let destroyed = false;
    let fired = false;
    let playingFired = false;
    let player: any = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    // Last observed playhead position, used to detect a loop restart (Shorts
    // that auto-loop jump the playhead back to ~0 without firing ENDED).
    let lastTime = -1;

    const fireCompletion = () => {
      if (fired) return;
      fired = true;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      callbackRef.current();
    };

    loadYouTubeAPI()
      .then((YT) => {
        if (destroyed || !iframeRef.current) return;
        try {
          player = new YT.Player(iframeRef.current, {
            events: {
              onReady: () => {
                // Start playback programmatically when requested. This is used
                // instead of autoplay=1 in the iframe src: the API replaces the
                // iframe on attach, which can reset an autoplay=1 player and
                // break completion tracking. Calling playVideo() here means the
                // API fully owns the player and completion events fire reliably.
                if (autoPlayRef.current) {
                  try {
                    player?.playVideo();
                  } catch {
                    // ignore — best-effort autoplay
                  }
                }
              },
              onStateChange: (e: { data: number }) => {
                // YT.PlayerState.PLAYING === 1
                if (e.data === 1 && !playingFired) {
                  playingFired = true;
                  playingRef.current?.();
                }
                // YT.PlayerState.ENDED === 0
                if (e.data === 0) {
                  fireCompletion();
                }
              },
            },
          });

          // Polling fallback for YouTube Shorts, which auto-loop in the
          // embedded player and restart seamlessly at the end WITHOUT
          // firing the ENDED event (state 0). Two detection strategies:
          //   1. End detection — getCurrentTime() reaches getDuration()
          //      (within 0.5s). Works when the API reports a real duration.
          //   2. Loop-reset detection — the playhead was advancing and
          //      suddenly jumps back to near zero (the loop restart).
          //      Needed because some Shorts report getDuration() === 0,
          //      which breaks strategy 1.
          pollTimer = setInterval(() => {
            if (
              fired ||
              !player ||
              typeof player.getCurrentTime !== "function"
            ) {
              return;
            }
            try {
              const current = player.getCurrentTime();
              const duration = player.getDuration();
              if (typeof current === "number") {
                // Strategy 1: reached the end.
                if (
                  typeof duration === "number" &&
                  duration > 0 &&
                  current >= duration - 0.5
                ) {
                  fireCompletion();
                  return;
                }
                // Strategy 2: playhead jumped backward (loop restart).
                if (lastTime > 1 && current < lastTime - 1) {
                  fireCompletion();
                  return;
                }
                lastTime = current;
              }
            } catch {
              // Player not ready or detached — ignore this tick.
            }
          }, 500);
        } catch {
          // If the API can't attach (e.g. iframe already gone), ignore.
        }
      })
      .catch(() => {
        // API failed to load — tracking is best-effort, never block playback.
      });

    return () => {
      destroyed = true;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      // Do NOT call player.destroy() — it would remove the iframe that
      // React owns. Just drop the reference; React unmounts the iframe.
      player = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, enabled]);
}
