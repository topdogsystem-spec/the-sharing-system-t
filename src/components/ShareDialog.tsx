import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Copy, Mail, MessageSquare, Check, Layers, Send } from "lucide-react";
import { copyText } from "@/lib/clipboard";
import { useCanText } from "@/hooks/useCanText";
import { cn } from "@/lib/utils";

// YouTube-style share dialog. Given a ready-to-share URL, lets the user pick
// how to share it: Text message (sms:), Email (mailto:), or Copy to clipboard.
// The parent owns the URL (already minted / built) and decides what happens
// after the dialog closes (e.g. starting the bundle flow for Sharing Plus).
//
// The Text option is dropped on devices with no SMS handler (Windows, Linux
// and ChromeOS desktops), where clicking it would silently do nothing.
//
// `title` / `description` let a caller name what is being shared — the
// calculator in the contact manager says "Share this calculator" instead of
// "Share this video".
//
// `bundlePrompt` adds a FIRST screen that asks whether the item should become
// part of a larger bundle. "Yes" hands control back to the caller (which sends
// the member to the library with the item already in a bundle); "No" reveals
// the usual Text / Email / Copy screen. Callers that omit it keep the single
// screen they have always had.
export type BundlePrompt = {
  /** The question on the first screen. */
  question?: string;
  /** One line under the question explaining the two choices. */
  description?: string;
  yesLabel?: string;
  noLabel?: string;
  /** "Yes" — the caller closes this dialog and opens the library. */
  onAddToBundle: () => void;
};

export const ShareDialog = ({
  open,
  onOpenChange,
  url,
  videoName,
  title = "Share this video",
  description = "Choose how you'd like to send the link.",
  bundlePrompt,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  videoName?: string;
  title?: string;
  description?: string;
  bundlePrompt?: BundlePrompt;
}) => {
  const [copied, setCopied] = useState(false);
  // Shown under the buttons after a copy so members know the link is now on
  // their device and ready to paste. Stays until the dialog is closed.
  const [showCopyHint, setShowCopyHint] = useState(false);
  const canText = useCanText();

  // Screen 1 asks whether this belongs in a bigger bundle; screen 2 is the
  // Text / Email / Copy chooser. Dialogs without a bundle prompt open straight
  // on screen 2.
  const hasBundlePrompt = Boolean(bundlePrompt);
  const [step, setStep] = useState<"bundle" | "share">(
    hasBundlePrompt ? "bundle" : "share",
  );
  // Every fresh open starts on the first screen again — a member who chose
  // "No" last time should be asked again for the next share.
  useEffect(() => {
    if (open) setStep(hasBundlePrompt ? "bundle" : "share");
  }, [open, hasBundlePrompt]);

  const handleCopy = async () => {
    const success = await copyText(url);
    if (success) {
      setCopied(true);
      setShowCopyHint(true);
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

  const optionClass =
    "flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 text-center transition-colors hover:border-primary/40 hover:bg-primary/5";

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setCopied(false);
          setShowCopyHint(false);
        }
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-md">
        {step === "bundle" && bundlePrompt ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {bundlePrompt.question ?? "Add this to a bundle?"}
              </DialogTitle>
              <DialogDescription>
                {bundlePrompt.description ??
                  "Send it on its own, or mix it with videos and pages in one shareable link."}
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-3 py-2">
              <button
                type="button"
                onClick={() => bundlePrompt.onAddToBundle()}
                className={optionClass}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Layers className="h-5 w-5" />
                </span>
                <span className="text-sm font-medium">
                  {bundlePrompt.yesLabel ?? "Yes, add to a bundle"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStep("share")}
                className={optionClass}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Send className="h-5 w-5" />
                </span>
                <span className="text-sm font-medium">
                  {bundlePrompt.noLabel ?? "No, just share this"}
                </span>
              </button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{description}</DialogDescription>
            </DialogHeader>

            {/* Share option buttons */}
            <div
              className={cn(
                "grid gap-3 py-2",
                canText ? "grid-cols-3" : "grid-cols-2",
              )}
            >
              {canText && (
                <button
                  type="button"
                  onClick={handleText}
                  className={optionClass}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <MessageSquare className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-medium">Text</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleEmail}
                className={optionClass}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Mail className="h-5 w-5" />
                </span>
                <span className="text-sm font-medium">Email</span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className={optionClass}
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

            {showCopyHint && (
              <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                The link is now saved on this device. Paste it into a text
                message, email, or social post whenever you're ready — it stays
                there until you copy something else.
              </p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
