// YouTube completion tracking via the IFrame postMessage protocol.
//
// Instead of loading the YouTube IFrame API script and calling
// `new YT.Player(iframe)` (which REPLACES the iframe element and conflicts
// with React's ownership — breaking tracking when React re-renders or
// conditionally mounts/unmounts the iframe, e.g. the bundle carousel), we
// talk to the embed directly via window.postMessage. The embed (with
// enablejsapi=1 in its src) responds with state-change and info-delivery
// messages. No external script is loaded and the iframe element is never
// replaced, so React keeps full ownership and tracking survives re-renders.
//
// PROTOCOL NOTE: every YouTube embed assigns itself a random `id` and
// `channel` and includes them in every message it posts. To subscribe to
// events you MUST send `{"event":"listening","id":<id>,"channel":<channel>}`
// echoing those exact values back — a bare `{"event":"listening"}` is ignored
// and the embed never emits onStateChange / infoDelivery, so completion
// silently never fires. We capture id+channel from the embed's first message
// (initialDelivery / onReady) and reuse them for the subscription and for
// command polls.
//
// Completion is detected three ways (the first to fire wins):
//   1. onStateChange with playerState === 0 (ENDED) — normal videos.
//   2. Playhead reaches duration − 0.5s — works when the API reports a real
//      duration.
//   3. Playhead jumps backward (lastTime > 1 → current < lastTime − 1) — the
//      auto-loop restart of YouTube Shorts, which never fires ENDED.

import { useEffect, useRef } from "react";

const YT_ORIGIN = "https://www.youtube.com";

/**
 * Track when a YouTube video is watched to the end, via postMessage.
 *
 * @param iframeRef   Ref to the <iframe> (must have enablejsapi=1 in src)
 * @param videoId     YouTube video id (re-attaches when it changes)
 * @param onComplete  Fires once when the video reaches the end
 * @param enabled     Only track when true (e.g. active carousel slide)
 * @param onPlaying   Fires once when playback actually starts (state 1)
 * @param _autoPlay   Unused — kept for API compatibility with callers that
 *                    previously passed it. Autoplay is controlled by the
 *                    iframe src, not this hook.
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
    const iframe = iframeRef.current;
    if (!iframe) return;

    let fired = false;
    let playingFired = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    // Last observed playhead position (seconds). Used for loop-reset detection.
    let lastTime = -1;
    // Reported video duration (seconds). 0 until the embed delivers it.
    let duration = 0;
    // The embed-assigned player session id + channel. Captured from the
    // embed's first message and echoed back to subscribe to events / send
    // commands. Without these the embed ignores our messages.
    let playerId: string | null = null;
    let playerChannel: string | null = null;
    // True once we've received ANY message from the embed (initialDelivery /
    // onReady), meaning our listener is wired up and the embed is talking to
    // us. Until then we keep re-sending the listening subscription on every
    // poll, because a single send on mount can be lost if the iframe hasn't
    // finished loading its embed script yet.
    let heardFromEmbed = false;

    const fireCompletion = () => {
      if (fired) return;
      fired = true;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      callbackRef.current();
    };

    // Send a command/event object to the YouTube embed iframe.
    const send = (obj: Record<string, unknown>) => {
      try {
        iframe.contentWindow?.postMessage(JSON.stringify(obj), YT_ORIGIN);
      } catch {
        // iframe gone or cross-origin blocked — ignore.
      }
    };

    // (Re)subscribe to player events. Includes the id + channel the embed
    // assigned once we know them; before that, sends a bare listening which
    // the embed also accepts. Re-sending is harmless and idempotent.
    const subscribe = () => {
      const payload: Record<string, unknown> = { event: "listening" };
      if (playerId) payload.id = playerId;
      if (playerChannel) payload.channel = playerChannel;
      send(payload);
    };

    // Check end-detection (strategy 2): playhead reached the duration.
    const checkEnd = () => {
      if (fired) return;
      if (duration > 0 && lastTime > 0 && lastTime >= duration - 0.5) {
        fireCompletion();
      }
    };

    const onMessage = (e: MessageEvent) => {
      // Only handle messages from OUR iframe (supports multiple iframes).
      if (e.source !== iframe.contentWindow) return;
      let data: any;
      try {
        data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (!data || typeof data !== "object") return;

      // Capture the embed-assigned id + channel from any message. The embed
      // includes these on initialDelivery / onReady / onStateChange / etc.
      if (typeof data.id === "string") playerId = data.id;
      if (typeof data.channel === "string") playerChannel = data.channel;
      heardFromEmbed = true;

      // The embed posts initialDelivery (and onReady) automatically on load.
      // Subscribe as soon as we know the id + channel.
      if (data.event === "initialDelivery" || data.event === "onReady") {
        // initialDelivery carries an info blob with the starting state.
        const info = data.info;
        if (info && typeof info === "object") {
          if (typeof info.duration === "number") duration = info.duration;
          if (typeof info.currentTime === "number") lastTime = info.currentTime;
        }
        subscribe();
      }

      if (data.event === "onStateChange") {
        const state = data.info?.playerState;
        // 1 = PLAYING
        if (state === 1 && !playingFired) {
          playingFired = true;
          playingRef.current?.();
        }
        // 0 = ENDED
        if (state === 0) {
          fireCompletion();
        }
      } else if (data.event === "infoDelivery") {
        const info = data.info;
        if (typeof info?.currentTime === "number") {
          const t = info.currentTime;
          // Strategy 3: playhead jumped backward (Shorts auto-loop restart).
          if (lastTime > 1 && t < lastTime - 1) {
            fireCompletion();
            return;
          }
          lastTime = t;
          checkEnd();
        }
        if (typeof info?.duration === "number") {
          duration = info.duration;
          checkEnd();
        }
      }
    };

    window.addEventListener("message", onMessage);

    // Best-effort: send listening immediately. If the embed hasn't assigned
    // an id/channel yet this is ignored; we re-send once we capture them.
    send({ event: "listening" });

    // Poll the playhead + duration every 500ms. The embed replies with
    // infoDelivery messages that onMessage checks for completion. This is the
    // fallback for Shorts that auto-loop without firing ENDED. We also
    // re-attempt the subscription each tick in case the id/channel arrived
    // since the last one.
    pollTimer = setInterval(() => {
      if (fired) return;
      // Keep re-subscribing until the embed has actually talked to us — a
      // single send on mount can be lost if the iframe hadn't loaded its
      // embed script yet. Once heardFromEmbed is true the subscription is
      // established and these re-sends are harmless no-ops.
      if (!heardFromEmbed) subscribe();
      send({
        event: "command",
        func: "getCurrentTime",
        args: [],
        id: playerId,
        channel: playerChannel,
      });
      send({
        event: "command",
        func: "getDuration",
        args: [],
        id: playerId,
        channel: playerChannel,
      });
    }, 500);

    return () => {
      window.removeEventListener("message", onMessage);
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, enabled]);
}
