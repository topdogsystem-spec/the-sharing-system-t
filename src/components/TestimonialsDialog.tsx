import { useEffect, useState } from "react";
import { Loader2, Plus, Star, Trash2, Quote, Pencil } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  listVideoTestimonialsAdmin,
  addVideoTestimonial,
  deleteVideoTestimonial,
  updateVideoTestimonial,
  type VideoTestimonial,
} from "@/lib/video-testimonials.functions";

const MAX_TESTIMONIALS = 4;

/**
 * Admin-only dialog to manage the testimonials shown beneath the buttons on
 * a video's Sharing Plus page. Up to 4 per video; each has a first name,
 * 1-5 star rating, and short text. Testimonials can be added, edited
 * (click the pencil to load one into the form), and removed.
 */
export const TestimonialsDialog = ({
  youtubeId,
  videoName,
  open,
  onOpenChange,
}: {
  youtubeId: string;
  videoName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const listFn = useServerFn(listVideoTestimonialsAdmin);
  const addFn = useServerFn(addVideoTestimonial);
  const deleteFn = useServerFn(deleteVideoTestimonial);
  const updateFn = useServerFn(updateVideoTestimonial);

  const [items, setItems] = useState<VideoTestimonial[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      // Reset the form when the dialog closes.
      setFirstName("");
      setRating(5);
      setText("");
      setEditingId(null);
      return;
    }
    let active = true;
    (async () => {
      setLoaded(false);
      try {
        const rows = await listFn({ data: { youtubeId } });
        if (active) setItems(rows);
      } catch (e: any) {
        toast.error(e?.message ?? "Couldn't load testimonials");
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [open, youtubeId, listFn]);

  const atMax = items.length >= MAX_TESTIMONIALS;
  const isEditing = editingId !== null;

  const resetForm = () => {
    setFirstName("");
    setRating(5);
    setText("");
    setEditingId(null);
  };

  const handleAdd = async () => {
    if (!firstName.trim() || !text.trim()) return;
    setSaving(true);
    try {
      const created = await addFn({
        data: {
          youtubeId,
          firstName: firstName.trim(),
          rating,
          testimonial: text.trim(),
        },
      });
      setItems((prev) => [...prev, created]);
      setFirstName("");
      setRating(5);
      setText("");
      toast.success("Testimonial added");
    } catch (e: any) {
      toast.error(e?.message ?? "Couldn't add testimonial");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (t: VideoTestimonial) => {
    setEditingId(t.id);
    setFirstName(t.firstName);
    setRating(t.rating);
    setText(t.testimonial);
  };

  const handleSaveEdit = async () => {
    if (!editingId || !firstName.trim() || !text.trim()) return;
    setSaving(true);
    try {
      const updated = await updateFn({
        data: {
          id: editingId,
          firstName: firstName.trim(),
          rating,
          testimonial: text.trim(),
        },
      });
      setItems((prev) => prev.map((t) => (t.id === editingId ? updated : t)));
      resetForm();
      toast.success("Testimonial updated");
    } catch (e: any) {
      toast.error(e?.message ?? "Couldn't update testimonial");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteFn({ data: { id } });
      setItems((prev) => prev.filter((t) => t.id !== id));
      if (editingId === id) resetForm();
      toast.success("Testimonial removed");
    } catch (e: any) {
      toast.error(e?.message ?? "Couldn't remove testimonial");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[85vh] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="border-b border-border px-5 py-4 text-left">
          <DialogTitle className="font-heading text-lg">
            Video Testimonials
          </DialogTitle>
          <DialogDescription className="mt-1 truncate text-sm">
            {videoName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {!loaded ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading…
            </div>
          ) : (
            <>
              {items.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No testimonials yet. Add up to {MAX_TESTIMONIALS} — they'll
                  appear beneath the buttons on this video's Sharing Plus page.
                </p>
              ) : (
                <ul className="space-y-2">
                  {items.map((t) => (
                    <li
                      key={t.id}
                      className={`rounded-xl border p-3 space-y-1 transition-colors ${
                        editingId === t.id
                          ? "border-primary/60 bg-primary/5"
                          : "border-border"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {t.firstName}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`h-3 w-3 ${
                                  i < t.rating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-muted-foreground/40"
                                }`}
                              />
                            ))}
                          </span>
                          <button
                            type="button"
                            aria-label="Edit testimonial"
                            disabled={deletingId === t.id || saving}
                            onClick={() =>
                              isEditing && editingId === t.id
                                ? resetForm()
                                : handleEdit(t)
                            }
                            className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus:outline-none disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Remove testimonial"
                            disabled={deletingId === t.id || saving}
                            onClick={() => handleDelete(t.id)}
                            className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus:outline-none disabled:opacity-50"
                          >
                            {deletingId === t.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {t.testimonial}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              {atMax && !isEditing ? (
                <p className="text-xs text-muted-foreground">
                  Maximum of {MAX_TESTIMONIALS} testimonials reached. Remove or
                  edit one to make changes.
                </p>
              ) : (
                <div className="space-y-2 rounded-xl border border-border p-3">
                  <p className="text-xs font-medium text-foreground">
                    {isEditing ? "Edit testimonial" : "Add a testimonial"}
                  </p>
                  <Input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value.slice(0, 60))}
                    placeholder="First name"
                    className="text-sm"
                  />
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">
                      Rating:
                    </span>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        tabIndex={-1}
                        aria-label={`${n} star${n > 1 ? "s" : ""}`}
                        onClick={() => setRating(n)}
                        className="focus:outline-none"
                      >
                        <Star
                          className={`h-5 w-5 transition-colors ${
                            n <= rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-muted-foreground/40 hover:text-amber-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <Textarea
                    value={text}
                    onChange={(e) => setText(e.target.value.slice(0, 600))}
                    placeholder="What they said…"
                    rows={3}
                    className="resize-none text-sm"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {text.length}/600
                    </span>
                    <div className="flex items-center gap-2">
                      {isEditing && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={saving}
                          onClick={resetForm}
                        >
                          Cancel
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        disabled={saving || !firstName.trim() || !text.trim()}
                        onClick={isEditing ? handleSaveEdit : handleAdd}
                      >
                        {saving ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : isEditing ? (
                          <Pencil className="mr-1.5 h-3.5 w-3.5" />
                        ) : (
                          <Plus className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        {isEditing ? "Save changes" : "Add"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Public display of a video's testimonials — used on the Sharing Plus pages
 * beneath the Learn More / Shop Now buttons.
 */
export const TestimonialList = ({
  testimonials,
}: {
  testimonials: VideoTestimonial[];
}) => {
  if (!testimonials.length) return null;
  return (
    <div className="mt-4 space-y-2">
      {testimonials.map((t) => (
        <div
          key={t.id}
          className="rounded-xl border border-border/60 bg-secondary/40 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Quote className="h-3 w-3 text-primary" />
              {t.firstName}
            </span>
            <span className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`h-3 w-3 ${
                    i < t.rating
                      ? "fill-amber-400 text-amber-400"
                      : "text-muted-foreground/40"
                  }`}
                />
              ))}
            </span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t.testimonial}
          </p>
        </div>
      ))}
    </div>
  );
};
