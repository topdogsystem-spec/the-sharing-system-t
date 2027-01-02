// Admin area for blog articles: write, edit, publish and delete the articles
// that appear in the Pages library and can be shared on their own or inside a
// bundle. Uses the same rich-text editor as the support portal, so an article
// can carry a header image, inline images, embedded videos and links.
//
// Every write goes through blog.functions.ts, which re-verifies the caller
// holds the admin role before touching the database.

import type { Editor } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useHydrated } from "@tanstack/react-router";
import {
  BookOpen,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  adminCreateBlogPost,
  adminDeleteBlogPost,
  adminListBlogPosts,
  adminSetBlogPostPublished,
  adminUpdateBlogPost,
} from "@/lib/blog.functions";
import type { BlogPost } from "@/lib/blog-types";
import { blogPostPath, slugifyTitle } from "@/lib/blog-types";
import { RichTextEditor } from "@/components/RichTextEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Draft = {
  id: string | null;
  title: string;
  slug: string;
  excerpt: string;
  headerImageUrl: string;
  body: string;
  productUrl: string;
  published: boolean;
};

const emptyDraft = (): Draft => ({
  id: null,
  title: "",
  slug: "",
  excerpt: "",
  headerImageUrl: "",
  body: "",
  productUrl: "",
  published: false,
});

const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export function BlogAdmin() {
  const listFn = useServerFn(adminListBlogPosts);
  const createFn = useServerFn(adminCreateBlogPost);
  const updateFn = useServerFn(adminUpdateBlogPost);
  const deleteFn = useServerFn(adminDeleteBlogPost);
  const publishFn = useServerFn(adminSetBlogPostPublished);
  const hydrated = useHydrated();

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // While creating, the slug follows the title until the admin edits it.
  const slugTouchedRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      setPosts(await listFn());
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openNew = () => {
    slugTouchedRef.current = false;
    setDraft(emptyDraft());
  };

  const openEdit = (post: BlogPost) => {
    slugTouchedRef.current = true;
    setDraft({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      headerImageUrl: post.headerImageUrl ?? "",
      body: post.body,
      productUrl: post.productUrl ?? "",
      published: !post.isDraft,
    });
  };

  const setTitle = (title: string) => {
    setDraft((d) => {
      if (!d) return d;
      const slug = slugTouchedRef.current ? d.slug : slugifyTitle(title);
      return { ...d, title, slug };
    });
  };

  const uploadHeaderImage = async (file: File) => {
    if (!supabase) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `blog-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.${ext}`;
      const { error } = await supabase.storage
        .from("announcements")
        .upload(path, file, { contentType: file.type });
      if (error) throw error;
      const { data: pub } = supabase.storage
        .from("announcements")
        .getPublicUrl(path);
      setDraft((d) => (d ? { ...d, headerImageUrl: pub.publicUrl } : d));
      toast.success("Header image uploaded.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    if (!draft.title.trim()) {
      toast.error("Please enter a title.");
      return;
    }
    const stripped = draft.body.replace(/<[^>]*>/g, "").trim();
    if (!stripped) {
      toast.error("Please write the article body.");
      return;
    }
    const slug = slugifyTitle(draft.slug || draft.title);
    if (!slug) {
      toast.error("Please enter a slug using letters, numbers and dashes.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: draft.title.trim(),
        slug,
        excerpt: draft.excerpt.trim(),
        headerImageUrl: draft.headerImageUrl.trim() || null,
        body: draft.body,
        productUrl: draft.productUrl.trim() || null,
        isDraft: !draft.published,
      };
      if (draft.id) {
        await updateFn({ data: { id: draft.id, ...payload } });
        toast.success("Article saved.");
      } else {
        await createFn({ data: payload });
        toast.success(draft.published ? "Article published." : "Draft saved.");
      }
      setDraft(null);
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (post: BlogPost) => {
    setBusyId(post.id);
    try {
      await publishFn({ data: { id: post.id, published: post.isDraft } });
      toast.success(
        post.isDraft ? "Article published." : "Article unpublished.",
      );
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update.";
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (post: BlogPost) => {
    if (
      !window.confirm(
        `Delete "${post.title}"? This cannot be undone — any share link that points at it will stop working.`,
      )
    ) {
      return;
    }
    setBusyId(post.id);
    try {
      await deleteFn({ data: { id: post.id } });
      toast.success("Article deleted.");
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete.";
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editor — opens above the list when creating or editing an article. */}
      {draft && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between font-heading text-lg">
              <span className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                {draft.id ? "Edit article" : "New article"}
              </span>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Close editor"
              >
                <X className="h-5 w-5" />
              </button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="blog-title">Title</Label>
                <Input
                  id="blog-title"
                  value={draft.title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Why fresh food matters"
                  maxLength={200}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="blog-slug">
                  Slug (the article's web address)
                </Label>
                <Input
                  id="blog-slug"
                  value={draft.slug}
                  onChange={(e) => {
                    slugTouchedRef.current = true;
                    setDraft({ ...draft, slug: e.target.value });
                  }}
                  placeholder="why-fresh-food-matters"
                  maxLength={80}
                />
                <p className="text-xs text-muted-foreground">
                  {blogPostPath(slugifyTitle(draft.slug || draft.title) || "…")}
                </p>
                {draft.id && (
                  <p className="text-xs text-muted-foreground">
                    Changing the web address keeps every share link that already
                    points at this article working — they are moved to the new
                    address when you save.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="blog-excerpt">Short description</Label>
              <Textarea
                id="blog-excerpt"
                value={draft.excerpt}
                onChange={(e) =>
                  setDraft({ ...draft, excerpt: e.target.value })
                }
                placeholder="One line that shows on the library card and under the title."
                maxLength={300}
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label>Header image</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={draft.headerImageUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, headerImageUrl: e.target.value })
                  }
                  placeholder="https://… or upload an image"
                  className="min-w-[240px] flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-2 h-4 w-4" />
                  )}
                  Upload
                </Button>
              </div>
              {draft.headerImageUrl.trim() && (
                <img
                  src={draft.headerImageUrl}
                  alt="Header preview"
                  className="mt-2 max-h-48 w-full rounded-lg object-cover"
                />
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadHeaderImage(file);
                  e.target.value = "";
                }}
              />
            </div>

            <div className="space-y-2">
              <Label>Article</Label>
              {hydrated ? (
                <RichTextEditor
                  value={draft.body}
                  onChange={(body) => setDraft((d) => (d ? { ...d, body } : d))}
                  placeholder="Write the article… use the image and video buttons to add pictures and videos."
                  editorRef={editorRef}
                  scrollable
                />
              ) : (
                <div className="flex h-40 items-center justify-center rounded-md border border-border bg-card">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Links to lifesabundance.com in the article carry the sharing
                member's rep ID automatically, the same as the Shop Now and
                Learn More buttons — just paste the product page address.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="blog-product">
                Life's Abundance product link (optional)
              </Label>
              <Input
                id="blog-product"
                value={draft.productUrl}
                onChange={(e) =>
                  setDraft({ ...draft, productUrl: e.target.value })
                }
                placeholder="https://lifesabundance.com/…"
              />
              <p className="text-xs text-muted-foreground">
                The Shop Now and Learn More buttons on the article point here,
                with the sharing member's rep ID attached. Left blank, they go
                to the Life's Abundance home page.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="blog-published"
                checked={draft.published}
                onCheckedChange={(published) =>
                  setDraft({ ...draft, published })
                }
              />
              <Label htmlFor="blog-published" className="cursor-pointer">
                {draft.published
                  ? "Published — visible in the Pages library"
                  : "Draft — only admins can see it"}
              </Label>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setDraft(null)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button onClick={() => void save()} disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                {draft.published ? "Save & publish" : "Save draft"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between font-heading text-lg">
            <span className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              Blog articles
            </span>
            {!draft && (
              <Button size="sm" onClick={openNew}>
                <Plus className="mr-2 h-4 w-4" />
                New article
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Published articles appear in the Pages library on the home page,
            where members can share them on their own or mix them into a bundle
            with videos.
          </p>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              <ImagePlus className="mx-auto mb-2 h-6 w-6 opacity-50" />
              No articles yet — click <strong>New article</strong> to write the
              first one.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {posts.map((post) => (
                <li
                  key={post.id}
                  className="flex flex-wrap items-center gap-3 py-3"
                >
                  {post.headerImageUrl ? (
                    <img
                      src={post.headerImageUrl}
                      alt=""
                      className="h-12 w-20 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded bg-primary/10 text-primary">
                      <BookOpen className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{post.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {blogPostPath(post.slug)} · updated{" "}
                      {formatDate(post.updatedAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                      post.isDraft
                        ? "bg-muted text-muted-foreground"
                        : "bg-primary/15 text-primary"
                    }`}
                  >
                    {post.isDraft ? "Draft" : "Published"}
                  </span>
                  <div className="flex items-center gap-1">
                    {!post.isDraft && (
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        title="Open the article"
                      >
                        <a
                          href={blogPostPath(post.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(post)}
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busyId === post.id}
                      onClick={() => void togglePublished(post)}
                    >
                      {post.isDraft ? "Publish" : "Unpublish"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyId === post.id}
                      onClick={() => void remove(post)}
                      title="Delete"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
