export interface YouTubeVideoMeta {
  title: string | null;
  authorName: string | null;
}

/**
 * Fetches the real YouTube video title (and channel) for a given video id
 * using YouTube's public oEmbed endpoint — no API key required. Returns
 * nulls on any failure so callers can fall back to a descriptive title.
 *
 * Runs only on the server (Cloudflare Worker) where `fetch` is available.
 */
export async function fetchYouTubeVideoMeta(
  youtubeId: string,
): Promise<YouTubeVideoMeta> {
  try {
    const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(
      youtubeId,
    )}`;
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return { title: null, authorName: null };
    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
    };
    return {
      title: typeof data.title === "string" ? data.title : null,
      authorName:
        typeof data.author_name === "string" ? data.author_name : null,
    };
  } catch {
    return { title: null, authorName: null };
  }
}
