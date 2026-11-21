import { useState, useEffect, useCallback } from "react";
import { ExternalLink, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StarDisplay } from "@/components/StarRating";
import { supabase } from "@/integrations/supabase/client";
import { findVideoName } from "@/components/videoCategories";

type ReviewRow = {
  youtube_id: string;
  reviewer_name: string;
  rating: number;
  review: string | null;
  created_at: string;
};

const videoLabel = (rawId: string) =>
  findVideoName(rawId) || rawId || "Unknown video";

/**
 * Public-facing "Share Video Experiences" card — mirrors the admin
 * Recent Reviews card. Loads the most recent reviews (readable by all
 * signed-in members via RLS) and shows the video name, reviewer, star
 * rating, date, and review text.
 */
export const ShareVideoExperiences = () => {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  const fetchRecent = useCallback(async () => {
    const { data, error } = await supabase
      .from("video_reviews")
      .select("youtube_id, reviewer_name, rating, review, created_at")
      .order("created_at", { ascending: false })
      .limit(12);
    if (!error && data) {
      setReviews(data as ReviewRow[]);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    fetchRecent();
  }, [fetchRecent]);

  return (
    <Card className="border-border/60 shadow-lg">
      <CardHeader>
        <CardTitle className="font-heading text-lg">
          Share Video Experiences
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!loaded ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Activity className="h-4 w-4 animate-pulse" />
            Loading recent experiences…
          </div>
        ) : reviews.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            <Activity className="h-4 w-4" />
            No experiences shared yet. Be the first to share feedback on a
            video!
          </div>
        ) : (
          <ul className="space-y-3">
            {reviews.map((r, i) => (
              <li
                key={i}
                className="rounded-lg border border-border bg-secondary/40 p-3"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {videoLabel(r.youtube_id)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        by {r.reviewer_name}
                      </p>
                    </div>
                    <a
                      href={`https://www.youtube.com/watch?v=${r.youtube_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground/60 transition-colors hover:text-primary"
                      aria-label="Open on YouTube"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StarDisplay value={r.rating} size={12} />
                    <span className="text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                {r.review && (
                  <p className="text-sm text-muted-foreground">{r.review}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
