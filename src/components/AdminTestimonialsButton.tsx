import { useCallback, useEffect, useState } from "react";
import { Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TestimonialsDialog } from "@/components/TestimonialsDialog";
import { useServerFn } from "@tanstack/react-start";
import { getVideoTestimonialsCount } from "@/lib/video-testimonials.functions";

/**
 * Admin-only control rendered under the Sharing Plus Link button on each
 * video card. Opens the testimonials manager for that video (max 4 per
 * video); the testimonials appear beneath the buttons on the video's
 * Sharing Plus page. Shows a count badge when testimonials exist.
 */
export const AdminTestimonialsButton = ({
  youtubeId,
  videoName,
  disabled = false,
}: {
  youtubeId: string;
  videoName: string;
  disabled?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const countFn = useServerFn(getVideoTestimonialsCount);

  const refreshCount = useCallback(async () => {
    try {
      const n = await countFn({ data: { youtubeId } });
      setCount(n);
    } catch {
      // ignore — the badge just won't show
    }
  }, [youtubeId, countFn]);

  useEffect(() => {
    refreshCount();
  }, [refreshCount]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) refreshCount();
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-full text-xs rounded-full"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Quote className="w-3 h-3 mr-2" />
        Testimonials
        {count > 0 && (
          <span className="ml-1.5 inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold leading-none min-w-[18px] h-[18px] px-1.5">
            {count}
          </span>
        )}
      </Button>
      <TestimonialsDialog
        youtubeId={youtubeId}
        videoName={videoName}
        open={open}
        onOpenChange={handleOpenChange}
      />
    </>
  );
};
