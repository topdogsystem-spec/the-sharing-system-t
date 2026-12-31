import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Copy,
  Mail,
  MessageSquare,
  Check,
  Layers,
  Send,
  UserPlus,
  Loader2,
} from "lucide-react";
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
//
// `contactPrompt` adds a LAST screen, shown once a share option has been
// picked: "Add this person to your contacts?". Saying yes saves the recipient
// in the Contact Manager (and attributes the link to them); saying no keeps the
// send out of the Contact Manager entirely. Callers whose link is already tied
// to a saved contact omit it.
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

export type ContactPrompt = {
  /** A name already typed earlier in the flow, used to prefill the field. */
  name?: string;
  /** "Yes" — save this person as a contact and attribute the link to them. */
  onAddContact: (name: string) => void | Promise<void>;
  /**
   * "No" — the member does not want this person tracked. Called when they
   * decline, or close the dialog on this screen, so a name typed earlier in the
   * flow is dropped from the link instead of lingering in Videos Sent.
   */
  onSkipContact?: () => void | Promise<void>;
};

type Step = "bundle" | "share" | "contact";

export const ShareDialog = ({
  open,
  onOpenChange,
  url,
  videoName,
  title = "Share this video",
  description = "Choose how you'd like to send the link.",
  bundlePrompt,
  contactPrompt,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  videoName?: string;
  title?: string;
  description?: string;
  bundlePrompt?: BundlePrompt;
  contactPrompt?: ContactPrompt;
}) => {
  const [copied, setCopied] = useState(false);
  // Shown under the buttons after a copy so members know the link is now on
  // their device and ready to paste. Stays until the dialog is closed.
  const [showCopyHint, setShowCopyHint] = useState(false);
  const canText = useCanText();

  // Screen 1 asks whether this belongs in a bigger bundle; screen 2 is the
  // Text / Email / Copy chooser; screen 3 asks whether to save the person as a
  // contact. Dialogs without a bundle prompt open straight on screen 2, and
  // without a contact prompt they end on screen 2.
  const hasBundlePrompt = Boolean(bundlePrompt);
  const hasContactPrompt = Boolean(contactPrompt);
  const [step, setStep] = useState<Step>(hasBundlePrompt ? "bundle" : "share");
  // The name the member confirms on the last screen, prefilled from the name
  // they typed into the share footer (if any).
  const [contactName, setContactName] = useState(contactPrompt?.name ?? "");
  const [savingContact, setSavingContact] = useState(false);
  // True once the member answered "yes" — closing the dialog afterwards must
  // not be read as a "no".
  const [contactSaved, setContactSaved] = useState(false);

  // Every fresh open starts on the first screen again — a member who chose
  // "No" last time should be asked again for the next share.
  useEffect(() => {
    if (open) {
      setStep(hasBundlePrompt ? "bundle" : "share");
      setContactSaved(false);
    }
  }, [open, hasBundlePrompt]);

  // A new recipient name (the next share) must not inherit the last one.
  useEffect(() => {
    if (open) setContactName(contactPrompt?.name ?? "");
  }, [open, contactPrompt?.name]);

  const handleCopy = async () => {
    const success = await copyText(url);
    if (success) {
      setCopied(true);
      setShowCopyHint(true);
      setTimeout(() => setCopied(false), 2500);
      // The link is on the clipboard — move on to the contact question.
      if (hasContactPrompt) setStep("contact");
    }
  };

  const handleText = () => {
    window.location.href = `sms:?&body=${encodeURIComponent(url)}`;
    if (hasContactPrompt) setStep("contact");
  };

  const handleEmail = () => {
    const subject = encodeURIComponent("A video I thought you'd like");
    const body = encodeURIComponent(url);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
    if (hasContactPrompt) setStep("contact");
  };

  const handleAddContact = async () => {
    const name = contactName.trim();
    if (!contactPrompt || !name) return;
    setSavingContact(true);
    try {
      await contactPrompt.onAddContact(name);
      setContactSaved(true);
    } finally {
      setSavingContact(false);
      onOpenChange(false);
    }
  };

  // Closing on the contact screen without answering is a "no": the name typed
  // earlier in the flow is dropped from the link, so the send never reads as a
  // saved contact in Videos Sent.
  const handleClose = () => {
    setCopied(false);
    setShowCopyHint(false);
    if (step === "contact" && contactPrompt && !contactSaved) {
      void contactPrompt.onSkipContact?.();
    }
    onOpenChange(false);
  };

  const optionClass =
    "flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 text-center transition-colors hover:border-primary/40 hover:bg-primary/5";

  // Shown after a Copy so members know the link is on their device and ready to
  // paste. Copying also moves straight on to the contact question, so this note
  // travels with them — it renders on whichever screen is showing.
  const copyHint = showCopyHint ? (
    <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
      The link is now saved on this device. Paste it into a text message, email,
      or social post whenever you're ready — it stays there until you copy
      something else.
    </p>
  ) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) handleClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        {step === "contact" && contactPrompt ? (
          <>
            <DialogHeader>
              <DialogTitle>Add this person to your contacts?</DialogTitle>
              <DialogDescription>
                Save them in your Contact Manager to see what they open and how
                they respond. Choose "No thanks" and this share stays out of
                your contacts.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="share-contact-name">Their name</Label>
                <Input
                  id="share-contact-name"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAddContact();
                    }
                  }}
                  placeholder="e.g. Tony Smith"
                  maxLength={100}
                  autoFocus
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  className="flex-1"
                  disabled={!contactName.trim() || savingContact}
                  onClick={() => void handleAddContact()}
                >
                  {savingContact ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="mr-2 h-4 w-4" />
                  )}
                  Add to contacts
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={handleClose}
                >
                  No thanks
                </Button>
              </div>

              {/* Copying jumps straight to this screen, so the "link is on your
                  device" note has to follow the member here. */}
              {copyHint}
            </div>
          </>
        ) : step === "bundle" && bundlePrompt ? (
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

            {copyHint}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
