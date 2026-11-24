import { useState } from "react";
import { Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TestimonialsDialog } from "@/components/TestimonialsDialog";

/**
 * Admin-only control rendered under the Sharing Plus Link button on each
 * video card. Opens the testimonials manager for that video (max 4 per
 * video); the testimonials appear beneath the buttons on the video's
 * Sharing Plus page.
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
      </Button>
      <TestimonialsDialog
        youtubeId={youtubeId}
        videoName={videoName}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
};
