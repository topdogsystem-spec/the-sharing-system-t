import { useCallback, useState } from "react";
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
}: {
  pageId: string;
  toast: any;
}) => {
  const mintBundle = useServerFn(mintShareBundle);
  // Set when the member opened the library from a contact's Share button, so
  // the minted link is attributed to that contact.
  const shareContact = useShareContact();
  const contactId = shareContact?.id;
  const [token, setToken] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);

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
