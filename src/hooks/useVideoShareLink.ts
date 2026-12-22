import { useCallback, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { mintShareToken } from "@/lib/share-tokens.functions";
import { buildShareUrl } from "@/lib/productLinks";
import { trackCopyLinkClick } from "@/lib/analytics-tracking";
import { supabase } from "@/integrations/supabase/client";
import { useShareContact } from "@/hooks/useShareContact";

export type ShareDialogState = { url: string; name?: string } | null;

type Args = {
  youtubeId: string;
  videoName?: string;
  categoryBadge: string;
  isLandscape?: boolean;
  canSharePlus: boolean;
  toast: any;
};

/**
 * Owns the Sharing Link / Sharing Plus Link plumbing for a single video card:
 * the lazily-minted opaque share token, the two "creating link…" busy flags,
 * the copy-link analytics ping, and the YouTube-style share dialog state.
 *
 * The token — not the raw affiliate id — goes in the URL, so non-entitled reps
 * can't self-credit by editing the link. Minted lazily on first click and
 * cached per card. It is intentionally NOT pre-minted on hover/focus: minting
 * inserts a row into share_tokens, which would show up as a phantom row in the
 * rep's Videos Sent list just from hovering the button.
 */
export const useVideoShareLink = ({
  youtubeId,
  videoName,
  categoryBadge,
  isLandscape,
  canSharePlus,
  toast,
}: Args) => {
  const mintToken = useServerFn(mintShareToken);
  // Set when the member opened the library from a contact's Share button, so
  // the minted link is attributed to that contact.
  const shareContact = useShareContact();
  const contactId = shareContact?.id;
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [copyingLink, setCopyingLink] = useState(false);
  const [copyingPage, setCopyingPage] = useState(false);
  const [shareDialog, setShareDialog] = useState<ShareDialogState>(null);

  // Record a Copy Link click for analytics. Fire-and-forget; only records for
  // a signed-in user. Called once per copy interaction.
  const recordCopyLink = useCallback(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void trackCopyLinkClick({
          userId: data.user.id,
          youtubeId,
          videoName,
          categoryBadge,
        });
      }
    });
  }, [youtubeId, videoName, categoryBadge]);

  const mint = useCallback(
    async (busy: "link" | "page"): Promise<string | null> => {
      if (shareToken) return shareToken;
      const setBusy = busy === "link" ? setCopyingLink : setCopyingPage;
      setBusy(true);
      try {
        const token = await mintToken({ data: { youtubeId, contactId } });
        setShareToken(token);
        return token;
      } catch {
        toast({
          title: "Copy failed",
          description: "Could not create your share link.",
          variant: "destructive",
        });
        return null;
      } finally {
        setBusy(false);
      }
    },
    [shareToken, mintToken, youtubeId, contactId, toast],
  );

  /**
   * "Sharing Link" button: entitled reps get a credit-bearing token URL,
   * everyone else gets the raw YouTube URL. Opens the share dialog.
   */
  const openSingleLink = useCallback(async () => {
    recordCopyLink();
    if (!canSharePlus) {
      setShareDialog({
        url: isLandscape
          ? `https://youtu.be/${youtubeId}`
          : `https://youtube.com/shorts/${youtubeId}`,
        name: videoName,
      });
      return;
    }
    const token = await mint("link");
    if (!token) return;
    setShareDialog({
      url: buildShareUrl(youtubeId, window.location.origin, token),
      name: videoName,
    });
  }, [recordCopyLink, canSharePlus, isLandscape, youtubeId, videoName, mint]);

  /**
   * "Sharing Plus Link" button: mints (or reuses) the token and hands it back
   * so the caller can start the bundle flow. Returns null when minting failed.
   */
  const startPlusLink = useCallback(async () => {
    recordCopyLink();
    return mint("page");
  }, [recordCopyLink, mint]);

  return {
    shareDialog,
    setShareDialog,
    copyingLink,
    copyingPage,
    openSingleLink,
    startPlusLink,
  };
};
