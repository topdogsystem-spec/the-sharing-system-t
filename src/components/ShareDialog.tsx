import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Copy, Mail, MessageSquare, Check } from "lucide-react";

// YouTube-style share dialog. Given a ready-to-share URL, lets the user pick
// how to share it: Text message (sms:), Email (mailto:), or Copy to clipboard.
// The parent owns the URL (already minted / built) and decides what happens
// after the dialog closes (e.g. starting the bundle flow for Sharing Plus).
export const ShareDialog = ({
  open,
  onOpenChange,
  url,
  videoName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  videoName?: string;
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    let success = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        success = true;
      } else {
        throw new Error("Clipboard API not available");
      }
    } catch {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = url;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        success = document.execCommand("copy");
        textArea.remove();
      } catch {
        success = false;
      }
    }
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleText = () => {
    window.location.href = `sms:?&body=${encodeURIComponent(url)}`;
  };

  const handleEmail = () => {
    const subject = encodeURIComponent("A video I thought you'd like");
    const body = encodeURIComponent(url);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) setCopied(false);
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share this video</DialogTitle>
          <DialogDescription>
            Choose how you'd like to send the link.
          </DialogDescription>
        </DialogHeader>

        {/* Share option buttons */}
        <div className="grid grid-cols-3 gap-3 py-2">
          <button
            type="button"
            onClick={handleText}
            className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <MessageSquare className="h-5 w-5" />
            </span>
            <span className="text-sm font-medium">Text</span>
          </button>

          <button
            type="button"
            onClick={handleEmail}
            className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Mail className="h-5 w-5" />
            </span>
            <span className="text-sm font-medium">Email</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              {copied ? (
                <Check className="h-5 w-5" />
              ) : (
                <Copy className="h-5 w-5" />
              )}
            </span>
            <span className="text-sm font-medium">
              {copied ? "Copied!" : "Copy"}
            </span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
