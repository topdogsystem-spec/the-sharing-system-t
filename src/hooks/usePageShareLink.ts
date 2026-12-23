import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { mintShareBundle } from "@/lib/share-bundles.functions";
import { useShareContact } from "@/hooks/useShareContact";

/**
 * Mints the one-page bundle token behind a page card's Sharing Plus Link
 * button. A single shared page is just a bundle that holds one page, so it
 * rides the same opaque-token plumbing as videos — and can be extended into a
 * mixed bundle when the rep chooses "Yes" on the follow-up prompt.
 *
 * Minted lazily on the first click and cached per card: minting inserts a row,
 * which would otherwise show up as a phantom entry in the rep's Videos Sent
 * list just from hovering the button.
 */
export const usePageShareLink = ({
  pageId,
  toast,
  bundlePhase = "idle",
}: {
  pageId: string;
  toast: any;
  /** The library's bundle flow phase, so a finished flow drops its token. */
  bundlePhase?: "idle" | "prompt" | "build" | "naming" | "acknowledged";
}) => {
  const mintBundle = useServerFn(mintShareBundle);
  // Set when the member opened the library from a contact's Share button, so
  // the minted link is attributed to that contact.
  const shareContact = useShareContact();
  const contactId = shareContact?.id;
  const [token, setToken] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);

  // The cached one-page token is only good for the flow it was minted for: the
  // flow deletes it when the rep chooses to build a bundle, and finalizes it
  // when the bundle is copied. Reusing it on the next click would hand out a
  // dead link, so drop it once a flow that actually ran has finished.
  const flowRanRef = useRef(false);
  useEffect(() => {
    if (bundlePhase !== "idle") {
      flowRanRef.current = true;
    } else if (flowRanRef.current) {
      flowRanRef.current = false;
      setToken(null);
    }
  }, [bundlePhase]);

  const mint = useCallback(async (): Promise<string | null> => {
    if (token) return token;
    setCopying(true);
    try {
      const next = await mintBundle({
        data: { videoIds: [], pageIds: [pageId], contactId },
      });
      setToken(next);
      return next;
    } catch {
      toast({
        title: "Could not create link",
        description: "Something went wrong creating your page link.",
        variant: "destructive",
      });
      return null;
    } finally {
      setCopying(false);
    }
  }, [token, mintBundle, pageId, contactId, toast]);

  return { mint, copying };
};
