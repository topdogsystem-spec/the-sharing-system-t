// Preview dialog for a blog article card in the Pages library. Fetches the
// published article by slug when it opens and shows the header image, title,
// excerpt and rich body — the same content a prospect sees on /blog/<slug> —
// without leaving the library.

import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { RichTextContent } from "@/components/RichTextEditor";
import { getBlogPostBySlug } from "@/lib/blog.functions";
import type { BlogPost } from "@/lib/blog-types";

export function BlogPreviewDialog({
  slug,
  title,
  open,
  onOpenChange,
}: {
  slug: string;
  /** Card title — shown in the header while the article loads. */
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const fetchPost = useServerFn(getBlogPostBySlug);
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setFailed(false);
    fetchPost({ data: { slug } })
      .then((row) => {
        if (active) setPost(row);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, slug, fetchPost]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[85vh] w-[calc(100vw-2rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:rounded-2xl"
        aria-describedby={undefined}
      >
        <div className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle className="font-heading text-lg leading-tight text-primary">
            {post?.title ?? title}
          </DialogTitle>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {loading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading article…
            </div>
          ) : failed ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Could not load this article. Please try again.
            </p>
          ) : !post ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              This article is no longer available.
            </p>
          ) : (
            <article>
              {post.headerImageUrl && (
                <img
                  src={post.headerImageUrl}
                  alt={post.title}
                  className="mb-4 aspect-[16/9] w-full rounded-xl object-cover shadow-sm"
                  loading="lazy"
                />
              )}
              {post.excerpt && (
                <p className="mb-4 text-sm text-muted-foreground">
                  {post.excerpt}
                </p>
              )}
              <RichTextContent html={post.body} />
            </article>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
