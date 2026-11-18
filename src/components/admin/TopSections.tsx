import { useState } from "react";

import type { AdminDashboardData } from "@/lib/admin.server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExternalLink } from "lucide-react";

const videoLabel = (
  videoName?: string | null,
  youtubeTitle?: string | null,
  rawId?: string | null,
) => youtubeTitle || videoName || rawId || "Unknown video";

function YouTubeLink({ id }: { id: string }) {
  return (
    <a
      href={`https://www.youtube.com/watch?v=${id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-muted-foreground/60 transition-colors hover:text-primary"
      aria-label="Open on YouTube"
    >
      <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function ViewAllToggle({
  showAll,
  setShowAll,
  total,
  topN = 10,
}: {
  showAll: boolean;
  setShowAll: (v: boolean) => void;
  total: number;
  topN?: number;
}) {
  const hiddenCount = total - topN;
  if (hiddenCount <= 0) return null;
  return (
    <div className="mt-3 flex justify-center">
      <Button variant="outline" size="sm" onClick={() => setShowAll(!showAll)}>
        {showAll ? `Show top ${topN}` : `View all (${total})`}
      </Button>
    </div>
  );
}

export function TopVideosSection({ data }: { data: AdminDashboardData }) {
  const [showAll, setShowAll] = useState(false);
  const TOP_N = 10;
  const rows = showAll ? data.topVideos : data.topVideos.slice(0, TOP_N);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg">
          Most-viewed videos
        </CardTitle>
      </CardHeader>
      <CardContent>
        {data.topVideos.length === 0 ? (
          <EmptyState text="No video views recorded yet." />
        ) : (
          <>
            <ol className="space-y-2">
              {rows.map((v, i) => (
                <li
                  key={v.youtube_id}
                  className="flex items-center gap-3 text-sm"
                >
                  <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {videoLabel(v.video_name, v.youtube_title, v.youtube_id)}
                    </p>
                    {v.youtube_title &&
                      v.video_name &&
                      v.youtube_title !== v.video_name && (
                        <p className="truncate text-xs text-muted-foreground">
                          {v.video_name}
                        </p>
                      )}
                    {v.category_badge && (
                      <p className="text-xs text-muted-foreground">
                        {v.category_badge}
                      </p>
                    )}
                  </div>
                  <YouTubeLink id={v.youtube_id} />
                  <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                    {v.views} {v.views === 1 ? "view" : "views"}
                  </span>
                </li>
              ))}
            </ol>
            <ViewAllToggle
              showAll={showAll}
              setShowAll={setShowAll}
              total={data.topVideos.length}
              topN={TOP_N}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function TopFavoritesSection({ data }: { data: AdminDashboardData }) {
  const [showAll, setShowAll] = useState(false);
  const TOP_N = 10;
  const rows = showAll ? data.topFavorites : data.topFavorites.slice(0, TOP_N);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg">
          Most favorited videos
        </CardTitle>
      </CardHeader>
      <CardContent>
        {data.topFavorites.length === 0 ? (
          <EmptyState text="No favorites saved yet." />
        ) : (
          <>
            <ol className="space-y-2">
              {rows.map((f, i) => (
                <li
                  key={f.video_id}
                  className="flex items-center gap-3 text-sm"
                >
                  <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {videoLabel(f.video_name, f.youtube_title, f.video_id)}
                    </p>
                    {f.youtube_title &&
                      f.video_name &&
                      f.youtube_title !== f.video_name && (
                        <p className="truncate text-xs text-muted-foreground">
                          {f.video_name}
                        </p>
                      )}
                  </div>
                  <YouTubeLink id={f.video_id} />
                  <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                    {f.saves} {f.saves === 1 ? "save" : "saves"}
                  </span>
                </li>
              ))}
            </ol>
            <ViewAllToggle
              showAll={showAll}
              setShowAll={setShowAll}
              total={data.topFavorites.length}
              topN={TOP_N}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function CopyLinkClicksSection({ data }: { data: AdminDashboardData }) {
  const [showAll, setShowAll] = useState(false);
  const TOP_N = 10;
  const rows = showAll
    ? data.topCopyLinkClicks
    : data.topCopyLinkClicks.slice(0, TOP_N);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg">
          Sharing link clicks
        </CardTitle>
      </CardHeader>
      <CardContent>
        {data.topCopyLinkClicks.length === 0 ? (
          <EmptyState text="No copy link clicks recorded yet." />
        ) : (
          <>
            <ol className="space-y-2">
              {rows.map((c, i) => (
                <li
                  key={c.youtube_id}
                  className="flex items-center gap-3 text-sm"
                >
                  <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {videoLabel(c.video_name, c.youtube_title, c.youtube_id)}
                    </p>
                    {c.youtube_title &&
                      c.video_name &&
                      c.youtube_title !== c.video_name && (
                        <p className="truncate text-xs text-muted-foreground">
                          {c.video_name}
                        </p>
                      )}
                    {c.category_badge && (
                      <p className="text-xs text-muted-foreground">
                        {c.category_badge}
                      </p>
                    )}
                  </div>
                  <YouTubeLink id={c.youtube_id} />
                  <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                    {c.clicks} {c.clicks === 1 ? "click" : "clicks"}
                  </span>
                  {c.last_click_at && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {new Date(c.last_click_at).toLocaleDateString()}
                    </span>
                  )}
                </li>
              ))}
            </ol>
            <ViewAllToggle
              showAll={showAll}
              setShowAll={setShowAll}
              total={data.topCopyLinkClicks.length}
              topN={TOP_N}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function TopCompletionsSection({ data }: { data: AdminDashboardData }) {
  const [showAll, setShowAll] = useState(false);
  const TOP_N = 10;
  const rows = showAll
    ? data.topCompletions
    : data.topCompletions.slice(0, TOP_N);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg">
          Video completion rate
        </CardTitle>
      </CardHeader>
      <CardContent>
        {data.topCompletions.length === 0 ? (
          <EmptyState text="No video completions recorded yet." />
        ) : (
          <>
            <ol className="space-y-2">
              {rows.map((c, i) => (
                <li
                  key={c.youtube_id}
                  className="flex items-center gap-3 text-sm"
                >
                  <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {videoLabel(c.video_name, c.youtube_title, c.youtube_id)}
                    </p>
                    {c.youtube_title &&
                      c.video_name &&
                      c.youtube_title !== c.video_name && (
                        <p className="truncate text-xs text-muted-foreground">
                          {c.video_name}
                        </p>
                      )}
                    {c.category_badge && (
                      <p className="text-xs text-muted-foreground">
                        {c.category_badge}
                      </p>
                    )}
                  </div>
                  <YouTubeLink id={c.youtube_id} />
                  <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                    {c.completions}{" "}
                    {c.completions === 1 ? "completion" : "completions"}
                  </span>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                    {c.completion_rate}%
                  </span>
                </li>
              ))}
            </ol>
            <ViewAllToggle
              showAll={showAll}
              setShowAll={setShowAll}
              total={data.topCompletions.length}
              topN={TOP_N}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
