// YouTube watch-depth tracking via the postMessage protocol — NO iframe
// replacement.
//
// The official `new YT.Player(iframe, ...)` API REPLACES the <iframe> element
// with a brand-new one that React does not own. On the next React re-render
// (e.g. when a completion/view callback updates state) React reconciles the
// stale virtual node and the player vanishes from the screen. That is why
// videos "disappeared after they began to play."
//
// Instead we talk to the embed through window.postMessage, which never
// touches the DOM element. React keeps full ownership of the iframe.
//
// Protocol (YouTube IFrame embed postMessage API):
//   1. The embed posts an `initialDelivery` message carrying its `id` +
//      `channel`. We capture them.
//   2. We echo back `{"event":"listening","id":...,"channel":...}` to
//      subscribe, plus `onStateChange` / `onReady` requests to get the
//      current state.
//   3. The embed posts `onStateChange` (data: -1 unstarted, 0 ended, 1
//      playing, 2 paused, 3 buffering, 5 cued) and `infoDelivery`
//      responses to our `getCurrentTime` / `getDuration` polls.
//
// Watch depth is reported as a fraction 0..1 of the video duration. We
// report the MAXIMUM progress reached (never a lower value, since seeking
// backward shouldn't reduce how much they've watched). The completion
// callback fires:
//   - On ENDED (state 0) with watchPct = 1.0 — a full watch.
//   - On PAUSE (state 2) with the max progress so far — a partial watch.
//   - On a backward playhead jump (Shorts auto-loop restart) with 1.0.
//   - On cleanup (unmount/navigation) with the max progress so far — so a
//     visitor who watches 60% then leaves still records 60%.
// Each fire is a distinct watch session, so re-watching the same video
// records again (the count reflects total watch sessions).

import { useEffect, useRef } from "react";

type MessageData = {
  event?: string;
  id?: string;
  channel?: string;
  info?: {
    currentTime?: number;
    duration?: number;
    currentTimeValue?: number;
    durationValue?: number;
  };
  infoDelivery?: unknown;
};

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

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let playingFired = false;
    let lastTime = -1;
    let duration = 0;
    let maxProgress = 0; // highest fraction of the video reached (0..1)
    let embedId: string | null = null;
    let embedChannel: string | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    // Report the current max progress as a watch session. Called on ENDED,
    // PAUSE, loop-restart, and cleanup. Each call is a distinct session so
    // re-watches count again.
    const report = (pct: number) => {
      if (cancelled) return;
      const clamped = Math.max(0, Math.min(1, pct));
      if (clamped <= 0) return; // nothing watched yet
      callbackRef.current(Math.round(clamped * 100) / 100);
    };

    // Send a command to the embed via its contentWindow.
    const send = (obj: Record<string, unknown>) => {
      const iframe = iframeRef.current;
      if (!iframe || !iframe.contentWindow) return;
      if (embedId != null) obj.id = embedId;
      if (embedChannel != null) obj.channel = embedChannel;
      try {
        iframe.contentWindow.postMessage(JSON.stringify(obj), "*");
      } catch {
        /* iframe gone */
      }
    };

    const onMessage = (e: MessageEvent) => {
      if (cancelled) return;
      if (typeof e.data !== "string") return;
      // Only handle messages from OUR iframe — the carousel loads many iframes
      // simultaneously, and without this filter the hook would capture the
      // first message from ANY embed (wrong id/channel), causing it to ignore
      // the actual video being watched and never detect completion.
      const iframe = iframeRef.current;
      if (!iframe || e.source !== iframe.contentWindow) return;
      let data: MessageData;
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }

      // Capture the embed's assigned id + channel from its first message.
      if (embedId == null && (data.id || data.channel)) {
        embedId = data.id ?? null;
        embedChannel = data.channel ?? null;
        // Subscribe to events. The embed will then post onStateChange,
        // onReady, and infoDelivery messages automatically.
        send({ event: "listening" });
      }

      if (data.event === "onStateChange") {
        // The postMessage protocol delivers the player state in `info`.
        const state =
          (data.info as unknown as number) ??
          (data as unknown as { data?: number }).data;
        // 1 = PLAYING
        if (state === 1 && !playingFired) {
          playingFired = true;
          playingRef.current?.();
        }
        // 0 = ENDED — full watch.
        if (state === 0) {
          maxProgress = 1;
          report(1);
        }
        // 2 = PAUSED — report the deepest point reached so far (partial watch).
        if (state === 2) {
          report(maxProgress);
        }
      }

      if (data.event === "infoDelivery" && data.info) {
        const t = data.info.currentTime ?? data.info.currentTimeValue;
        const d = data.info.duration ?? data.info.durationValue;
        // Duration may arrive in a separate message from currentTime, so
        // update it independently.
        if (typeof d === "number" && d > 0) duration = d;
        if (typeof t === "number") {
          // Strategy 3: playhead jumped backward (Shorts auto-loop restart) —
          // the loop means they watched the whole thing once.
          if (lastTime > 1 && t < lastTime - 1) {
            maxProgress = 1;
            report(1);
            return;
          }
          lastTime = t;
          // Track the maximum progress reached (never decrease on seek back).
          if (duration > 0 && t > 0) {
            const progress = t / duration;
            if (progress > maxProgress) maxProgress = progress;
          }
        }
      }
    };

    window.addEventListener("message", onMessage);

    // Poll current time + duration so we capture watch depth even if the
    // visitor pauses or leaves without the video ending. Once we subscribe
    // (via "listening") the embed posts onStateChange + infoDelivery events
    // automatically, so we only nudge for the initial subscription.
    pollTimer = setInterval(() => {
      if (cancelled) return;
      if (embedId == null) {
        // Nudge the embed to emit its initialDelivery (id/channel) so we can
        // subscribe. The embed doesn't always emit it on its own.
        send({ event: "listening" });
      }
    }, 2500);

    return () => {
      // Report the deepest point reached BEFORE we tear down, so a partial
      // watch (visitor leaves mid-video) still records. The guard inside
      // `report` checks `cancelled`, so we must call it before flipping the
      // flag — otherwise the "leave at 50%" case silently drops to 0%.
      report(maxProgress);
      cancelled = true;
      window.removeEventListener("message", onMessage);
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, enabled]);
}
