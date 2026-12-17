import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  RotateCcw,
  Save,
  Search,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";

import { categories, type VideoItem } from "@/components/videoCategories";
import { VIDEO_PAGE_CONFIG } from "@/lib/videoPageConfig";
import { getProductUrl } from "@/lib/productLinks";
import {
  adminListVideoPageLinks,
  adminResetVideoPageLink,
  adminSaveVideoPageLink,
} from "@/lib/video-page-links.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type LibraryVideo = {
  youtubeId: string;
  name: string;
  nums: number[];
  placements: string[];
  isLandscape: boolean;
  hasCustomPage: boolean;
};

/**
 * Every distinct YouTube video in the library, with the placements it appears
 * in. Product links are stored per YouTube id, so duplicate placements of the
 * same clip collapse into one row here.
 */
function buildLibraryVideos(): LibraryVideo[] {
  const byId = new Map<string, LibraryVideo>();

  const add = (video: VideoItem, placement: string) => {
    if (video.special) return;
    const existing = byId.get(video.id);
    if (existing) {
      if (video.num && !existing.nums.includes(video.num)) {
        existing.nums.push(video.num);
      }
      if (!existing.placements.includes(placement)) {
        existing.placements.push(placement);
      }
      if (video.isLandscape) existing.isLandscape = true;
      return;
    }
    byId.set(video.id, {
      youtubeId: video.id,
      name: video.name ?? video.id,
      nums: video.num ? [video.num] : [],
      placements: [placement],
      isLandscape: video.isLandscape ?? false,
      hasCustomPage: Boolean(VIDEO_PAGE_CONFIG[video.id]),
    });
  };

  for (const category of categories) {
    for (const video of category.videos) add(video, category.badge);
    for (const sub of category.subCategories ?? []) {
      for (const video of sub.videos) {
        add(video, `${category.badge} › ${sub.name}`);
      }
    }
  }

  return [...byId.values()].sort(
    (a, b) => (a.nums[0] ?? 9999) - (b.nums[0] ?? 9999),
  );
}

function siteOrigin(): string {
  return typeof window === "undefined" ? "" : window.location.origin;
}

export function SuperAdminVideoLinks() {
  const listLinks = useServerFn(adminListVideoPageLinks);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const {
    data: rows,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["super-admin-video-links"],
    queryFn: () => listLinks(),
  });

  const savedLinks = useMemo(() => {
    const map: Record<string, string> = {};
    for (const row of rows ?? []) map[row.youtubeId] = row.productUrl;
    return map;
  }, [rows]);

  const videos = useMemo(() => buildLibraryVideos(), []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return videos;
    return videos.filter(
      (video) =>
        video.name.toLowerCase().includes(q) ||
        video.youtubeId.toLowerCase().includes(q) ||
        video.placements.some((p) => p.toLowerCase().includes(q)),
    );
  }, [videos, search]);

  const editedCount = Object.keys(savedLinks).length;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="p-6 text-sm text-muted-foreground">
          {error instanceof Error
            ? error.message
            : "Could not load the saved video links."}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Link2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading text-lg font-bold">Video page links</h2>
            <p className="text-xs text-muted-foreground">
              {videos.length} videos · {editedCount} edited ·{" "}
              {videos.length - editedCount} using the built-in default
            </p>
          </div>
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, ID, or category"
            className="pl-9"
            aria-label="Search videos"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            No videos match “{search.trim()}”.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((video) => (
            <VideoLinkRow
              key={video.youtubeId}
              video={video}
              savedUrl={savedLinks[video.youtubeId]}
              onChanged={() => {
                void queryClient.invalidateQueries({
                  queryKey: ["super-admin-video-links"],
                });
                void queryClient.invalidateQueries({
                  queryKey: ["video-page-links"],
                });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function VideoLinkRow({
  video,
  savedUrl,
  onChanged,
}: {
  video: LibraryVideo;
  savedUrl?: string;
  onChanged: () => void;
}) {
  const saveLink = useServerFn(adminSaveVideoPageLink);
  const resetLink = useServerFn(adminResetVideoPageLink);

  const defaultUrl = getProductUrl(video.youtubeId);
  const effectiveUrl = savedUrl ?? defaultUrl;
  const [draft, setDraft] = useState(effectiveUrl);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [copied, setCopied] = useState(false);

  // Keep the field in step when the stored value changes (save / reset).
  useEffect(() => {
    setDraft(effectiveUrl);
  }, [effectiveUrl]);

  const pageUrl = `${siteOrigin()}/v/${video.youtubeId}`;
  const dirty = draft.trim() !== effectiveUrl;

  const handleSave = async () => {
    const value = draft.trim();
    if (!value) {
      toast.error("Enter a link first.");
      return;
    }
    setSaving(true);
    try {
      await saveLink({
        data: { youtubeId: video.youtubeId, productUrl: value },
      });
      toast.success(`Link saved for ${video.name}.`);
      onChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save that link.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetLink({ data: { youtubeId: video.youtubeId } });
      toast.success(`${video.name} is back to its built-in link.`);
      onChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not reset that link.",
      );
    } finally {
      setResetting(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy the link.");
    }
  };

  return (
    <Card className="border-border/60">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-heading text-sm font-bold">
              {video.nums.length > 0 && (
                <span className="text-muted-foreground">
                  #{video.nums.join(", #")} ·{" "}
                </span>
              )}
              {video.name}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {video.placements.join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {video.isLandscape ? "Landscape" : "Portrait"}
            </span>
            {video.hasCustomPage && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                Custom page
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                savedUrl
                  ? "bg-primary/10 text-primary"
                  : "bg-secondary text-muted-foreground"
              }`}
            >
              {savedUrl ? "Edited" : "Default"}
            </span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {/* Public page link */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Video page link
            </p>
            <div className="flex items-center gap-1.5">
              <Input
                readOnly
                value={pageUrl}
                aria-label={`Page link for ${video.name}`}
                className="font-mono text-xs"
                onFocus={(e) => e.currentTarget.select()}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleCopy}
                aria-label="Copy page link"
                title="Copy page link"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-primary" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
              <Button
                asChild
                variant="outline"
                size="icon"
                title="Open video page"
              >
                <a
                  href={pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open the page for ${video.name}`}
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="icon"
                title="Open on YouTube"
              >
                <a
                  href={`https://youtu.be/${video.youtubeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${video.name} on YouTube`}
                >
                  <Youtube className="h-4 w-4" />
                </a>
              </Button>
            </div>
            <p className="font-mono text-[10px] text-muted-foreground">
              YouTube ID: {video.youtubeId}
            </p>
          </div>

          {/* Editable product link */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Product link (Learn More / Shop Now)
            </p>
            <div className="flex items-center gap-1.5">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="https://lifesabundance.com/..."
                aria-label={`Product link for ${video.name}`}
                className="font-mono text-xs"
                spellCheck={false}
              />
              <Button
                type="button"
                size="icon"
                onClick={handleSave}
                disabled={saving || !dirty}
                aria-label="Save product link"
                title="Save product link"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
              </Button>
              {savedUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleReset}
                  disabled={resetting}
                  aria-label="Reset to the built-in link"
                  title="Reset to the built-in link"
                >
                  {resetting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="h-4 w-4" />
                  )}
                </Button>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {savedUrl ? (
                <>
                  Built-in default:{" "}
                  <span className="font-mono">{defaultUrl}</span>
                </>
              ) : (
                "Saving here overrides the built-in link for every share page."
              )}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
