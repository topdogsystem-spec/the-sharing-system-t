/**
 * Reads a YouTube video's runtime (in seconds) from YouTube's public player
 * metadata endpoint. No API key required. Returns null on any failure so the
 * card can simply omit the length.
 *
 * Runs only on the server (Cloudflare Worker) where `fetch` is available.
 * Used as a fallback for videos that aren't in the static VIDEO_DURATIONS map.
 */
export async function fetchVideoDurationSeconds(
  youtubeId: string,
): Promise<number | null> {
  try {
    const res = await fetch("https://www.youtube.com/youtubei/v1/player", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context: {
          client: { clientName: "WEB", clientVersion: "2.20240101.00.00" },
        },
        videoId: youtubeId,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      videoDetails?: { lengthSeconds?: string };
    };
    const seconds = Number(data.videoDetails?.lengthSeconds);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
  } catch {
    return null;
  }
}
