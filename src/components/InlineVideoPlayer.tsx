import { memo, useRef } from "react";
import { useYouTubeCompletion } from "@/hooks/useYouTubeIframe";

// Inline (desktop) YouTube player, memoized so the parent's re-renders
// (YouTube title fetch, watched-toggle state changes) never reconcile this
// subtree. The YouTube IFrame API can replace the <iframe> element when it
// attaches; if React still "owned" the iframe, the next parent re-render
// would remove the API's player iframe — the "video disappears after
// clicking play" bug. memo + a stable callbacks ref keeps React's hands off
// the iframe after the player attaches. The completion hook lives here so it
// holds the iframe ref internally.
export type InlinePlayerCallbacks = {
  current: {
    onComplete: (watchPct: number) => void;
    onPlaying?: () => void;
  };
};

export const InlineVideoPlayer = memo(function InlineVideoPlayer({
  videoId,
  src,
  title,
  enabled,
  callbacksRef,
}: {
  videoId: string;
  src: string;
  title: string;
  enabled: boolean;
  callbacksRef: InlinePlayerCallbacks;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  useYouTubeCompletion(
    iframeRef,
    videoId,
    (pct) => callbacksRef.current.onComplete(pct),
    enabled,
    () => callbacksRef.current.onPlaying?.(),
  );
  return (
    <iframe
      ref={iframeRef}
      className="absolute inset-0 w-full h-full"
      src={src}
      title={title}
      frameBorder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
    />
  );
});
