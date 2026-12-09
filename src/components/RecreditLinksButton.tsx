import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { recreditShareLinks } from "@/lib/share-tokens.functions";

/**
 * A small button shown on the profile page beneath the rep-ID field. When a
 * member changes their Life's Abundance rep ID (e.g. to correct a wrong one or
 * after switching sponsors), this applies the new ID to every link they've
 * already shared. New links minted going forward carry the snapshot
 * automatically, so this is only needed for legacy links.
 */
export function RecreditLinksButton({ disabled }: { disabled?: boolean }) {
  const recredit = useServerFn(recreditShareLinks);
  const [busy, setBusy] = useState(false);

  const handleRecredit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await recredit({ data: undefined as never });
      if (res?.recredited) {
        toast.success("Your existing share links now use your current rep ID.");
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      if (message === "NO_AFFILIATE_ID") {
        toast.error("Enter your rep ID and save before re-crediting links.");
      } else if (message.startsWith("Forbidden")) {
        toast.error("Share links are a premium feature.");
      } else {
        toast.error(message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={disabled || busy}
      onClick={handleRecredit}
      className="mt-1 h-7 px-2 text-xs font-medium text-primary hover:bg-primary/10"
    >
      {busy ? (
        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
      ) : (
        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
      )}
      Apply to my existing links
    </Button>
  );
}
