import { useState, useCallback, useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { mintShareBundle } from "@/lib/share-bundles.functions";
import {
  updateShareRecipientName,
  deleteShareToken,
  addShareToContacts,
  markShareUntracked,
} from "@/lib/share-tokens.functions";
import { buildBundleShareUrl, buildShareUrl } from "@/lib/productLinks";
import { copyText } from "@/lib/clipboard";
import { MAX_BUNDLE_ITEMS, bundleContentsLabel } from "@/lib/library-pages";
import { shareContactPromptFor } from "@/lib/share-contact-prompt";

// Sharing Plus bundle selection, reworked around the Sharing Plus Link button.
// A bundle holds up to MAX_BUNDLE_ITEMS items — videos from the video library
// and pages from the Pages library, in any mix. The flow is:
//
//  1. The rep clicks Sharing Plus Link on a video or a page → a footer prompt
//     appears asking "Would you like to choose more videos or pages for your
//     shareable page?".
//  2. "No" → the single link was already copied. The bar transitions to a
//     "naming" phase: an optional page title + Share, which opens the share
//     dialog (Text / Email / Copy). The dialog's LAST screen asks "Add this
//     person to your contacts?" — the one place the recipient's name is asked
//     for. "Yes" saves them (Contact Manager + Videos Sent); "No thanks" marks
//     the link untracked so it leaves no record in either place. Then a brief
//     acknowledgment auto-dismisses after 3 seconds.
//  3. "Yes" → enters "build" mode. The first item is already in the bundle;
//     clicking Sharing Plus Link on additional cards adds them (up to 4
//     total). The footer then shows a Copy Bundle Link button to finalize a
//     /b/<token> page. After the bundle link is copied, the same "naming"
//     phase appears.
//
// The hook exposes a small state machine: `idle` → `prompt` → `build` →
// `naming` → `acknowledged` → `idle`.
//
// Clipboard reliability: browsers only permit navigator.clipboard.writeText()
// within a short "transient activation" window after a user gesture. Awaiting
// the bundle-mint server function before writing would expire that window and
// the copy silently fails. So we pre-mint the bundle token whenever the
// selection changes (fire-and-forget) and cache the resulting URL; the final
// Copy Bundle Link click then writes the cached URL synchronously inside the
// gesture.
export const MAX_BUNDLE_VIDEOS = MAX_BUNDLE_ITEMS;

export type BundlePhase =
  "idle" | "prompt" | "build" | "naming" | "acknowledged";

const arraysEqual = (a: string[], b: string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

// How long the in-footer "Link copied" confirmation stays up. Kept short so it
// never sits over the bar's controls for long.
const COPIED_NOTICE_MS = 2000;

export const useBundleSelection = (
  toast: any,
  // Set when the member opened the library from a contact's Share button: the
  // minted bundle is attributed to that contact and the naming step is
  // prefilled with their name.
  contact?: { id: string; name: string } | null,
) => {
  const contactId = contact?.id;
  const [phase, setPhase] = useState<BundlePhase>("idle");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // Pages from the Pages library in this bundle (the calculator today).
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [copyingBundle, setCopyingBundle] = useState(false);
  const [ackMessage, setAckMessage] = useState<string | null>(null);
  // A short "Link copied" confirmation. It renders centered INSIDE the footer
  // bar instead of as a corner toast, which used to sit on top of the bar's own
  // controls. It clears itself after COPIED_NOTICE_MS.
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const copiedNoticeTimer = useRef<number | null>(null);
  const [pageTitle, setPageTitle] = useState("");
  const [namingToken, setNamingToken] = useState<string | null>(null);
  const [namingType, setNamingType] = useState<"video" | "bundle">("video");
  // True while the flow was started from a page card, so the acknowledgment
  // copy can say "page link" instead of "video link".
  const [namingIsPage, setNamingIsPage] = useState(false);
  // YouTube-style share dialog (Text / Email / Copy). It opens ONLY after the
  // rep saves or skips the recipient name in the naming phase — not when the
  // bundle is finalized. Closing it transitions to the acknowledgment phase.
  // This is NOT opened on the initial Sharing Plus Link click — that just
  // starts the selection flow.
  const [shareDialog, setShareDialog] = useState<{
    url: string;
    name?: string;
  } | null>(null);
  const [shareDialogName, setShareDialogName] = useState<string | null>(null);
  // The link URL staged for sharing. Set when the bundle is finalized (or the
  // single-item "No" path is taken); consumed when the naming phase's
  // Save/Skip opens the share dialog.
  const [pendingShareUrl, setPendingShareUrl] = useState<string | null>(null);
  const mintBundle = useServerFn(mintShareBundle);
  const updateName = useServerFn(updateShareRecipientName);
  const deleteToken = useServerFn(deleteShareToken);
  const attachContact = useServerFn(addShareToContacts);
  const markUntracked = useServerFn(markShareUntracked);

  // Pre-minted bundle URL + token for the current selection, plus the
  // in-flight mint promise so a fast click can await the right mint instead of
  // starting a duplicate.
  const [cachedBundle, setCachedBundle] = useState<{
    url: string;
    videoIds: string[];
    pageIds: string[];
    token: string;
  } | null>(null);
  const mintIdsRef = useRef<{ videoIds: string[]; pageIds: string[] }>({
    videoIds: [],
    pageIds: [],
  });
  const mintPromiseRef = useRef<Promise<string | null> | null>(null);
  // The currently pre-minted DRAFT bundle token. Drafts are minted ahead of
  // the final "Copy Bundle Link" click for clipboard reliability, but they
  // must NOT linger in the database (and the Videos Sent dashboard) if the
  // rep changes the selection or exits without finalizing. Only finalized
  // bundles — after Copy Bundle Link succeeds — persist. handleCopyBundle
  // clears this ref on success so the finalized token is never cleaned up.
  const preMintedTokenRef = useRef<string | null>(null);

  const totalSelected = selectedIds.length + selectedPageIds.length;

  useEffect(() => {
    if (phase !== "build" || totalSelected === 0) {
      // Leaving build mode or clearing the selection — delete any pre-minted
      // draft so it doesn't show up as a phantom row in Videos Sent.
      if (preMintedTokenRef.current) {
        deleteToken({
          data: { token: preMintedTokenRef.current, pageType: "bundle" },
        }).catch(() => {});
        preMintedTokenRef.current = null;
      }
      setCachedBundle(null);
      mintPromiseRef.current = null;
      return;
    }
    // Selection changed — delete the previous draft before minting a new one.
    if (preMintedTokenRef.current) {
      deleteToken({
        data: { token: preMintedTokenRef.current, pageType: "bundle" },
      }).catch(() => {});
      preMintedTokenRef.current = null;
    }
    const videoIds = selectedIds;
    const pageIds = selectedPageIds;
    mintIdsRef.current = { videoIds, pageIds };
    const p = mintBundle({ data: { videoIds, pageIds, contactId } })
      .then((token) => {
        if (
          arraysEqual(mintIdsRef.current.videoIds, videoIds) &&
          arraysEqual(mintIdsRef.current.pageIds, pageIds) &&
          token
        ) {
          setCachedBundle({
            url: buildBundleShareUrl(token, window.location.origin),
            videoIds,
            pageIds,
            token,
          });
          preMintedTokenRef.current = token;
        }
        return token;
      })
      .catch(() => null);
    mintPromiseRef.current = p;
  }, [
    selectedIds,
    selectedPageIds,
    totalSelected,
    phase,
    mintBundle,
    deleteToken,
    contactId,
  ]);

  const dismissAfterAck = useCallback((ms = 3000) => {
    window.setTimeout(() => {
      setPhase("idle");
      setAckMessage(null);
    }, ms);
  }, []);

  // Show the in-footer "Link copied" confirmation for a couple of seconds.
  const showCopiedNotice = useCallback((message: string) => {
    if (copiedNoticeTimer.current !== null) {
      window.clearTimeout(copiedNoticeTimer.current);
    }
    setCopiedNotice(message);
    copiedNoticeTimer.current = window.setTimeout(() => {
      setCopiedNotice(null);
      copiedNoticeTimer.current = null;
    }, COPIED_NOTICE_MS);
  }, []);

  // Never leave a timer running past unmount.
  useEffect(
    () => () => {
      if (copiedNoticeTimer.current !== null) {
        window.clearTimeout(copiedNoticeTimer.current);
      }
    },
    [],
  );

  // Called when the rep clicks Sharing Plus Link on a video while idle. Seeds
  // the bundle with that video, caches the minted token for naming, and shows
  // the "choose more?" prompt.
  const startFromVideo = useCallback(
    (videoId: string, token?: string, name?: string) => {
      setSelectedIds([videoId]);
      setSelectedPageIds([]);
      setNamingToken(token ?? null);
      setNamingType("video");
      setNamingIsPage(false);
      setShareDialogName(name ?? null);
      // A fresh bundle must never inherit the previous page title. Leaving it
      // set made the next link preview as the last person's page ("Hey Jon…")
      // even though the videos were new.
      setPageTitle("");
      setPendingShareUrl(null);
      setPhase("prompt");
      setAckMessage(null);
    },
    [],
  );

  // Called when the rep clicks Sharing Plus Link on a page card. The page card
  // mints a one-page bundle token first (same clipboard-reliability pattern as
  // the video card), so "No" can copy the single page link synchronously.
  const startFromPage = useCallback(
    (pageId: string, token?: string, name?: string) => {
      setSelectedIds([]);
      setSelectedPageIds([pageId]);
      setNamingToken(token ?? null);
      setNamingType("bundle");
      setNamingIsPage(true);
      setShareDialogName(name ?? null);
      setPageTitle("");
      setPendingShareUrl(null);
      setPhase("prompt");
      setAckMessage(null);
    },
    [],
  );

  // Opens the library already in build mode with `pageId` in the bundle — used
  // when the member chose "make this part of a larger bundle" somewhere other
  // than the library (the contact manager's calculator share). No prompt and no
  // single-item token: the page is simply the first item of the bundle.
  const startBuildFromPage = useCallback((pageId: string) => {
    setSelectedIds([]);
    setSelectedPageIds([pageId]);
    setNamingToken(null);
    setNamingType("bundle");
    setNamingIsPage(true);
    setPageTitle("");
    setPendingShareUrl(null);
    setPhase("build");
    setAckMessage(null);
  }, []);

  // "No" on the prompt: the rep wants to share just the single item. Stage the
  // single link for sharing and go straight to the naming phase. The share
  // dialog opens only after Save/Skip is clicked.
  const declinePrompt = useCallback(() => {
    if (namingIsPage) {
      // A single page is shared as a one-page bundle (/b/<token>).
      if (namingToken) {
        const url = buildBundleShareUrl(namingToken, window.location.origin);
        setPendingShareUrl(url);
        void copyText(url).then((copied) => {
          if (copied) showCopiedNotice("Link copied");
        });
      }
      setNamingType("bundle");
      setPhase("naming");
      return;
    }
    setNamingType("video");
    if (namingToken && selectedIds[0]) {
      const url = buildShareUrl(
        selectedIds[0],
        window.location.origin,
        namingToken,
      );
      setPendingShareUrl(url);
      // Copy now, inside the click gesture. Staging the URL alone left the
      // clipboard holding whatever was copied last time.
      void copyText(url).then((copied) => {
        if (copied) showCopiedNotice("Link copied");
      });
    }
    setPhase("naming");
  }, [namingIsPage, namingToken, selectedIds, showCopiedNotice]);

  // "Yes" on the prompt: enter build mode. The seeded item stays selected.
  // Delete the single-item token that was minted/copied for the first card so
  // it doesn't linger in the database as a duplicate row next to the bundle.
  const acceptPrompt = useCallback(() => {
    if (namingToken) {
      deleteToken({ data: { token: namingToken, pageType: namingType } }).catch(
        () => {},
      );
    }
    setNamingToken(null);
    setPhase("build");
    setAckMessage(null);
  }, [namingToken, namingType, deleteToken]);

  // In build mode, add/remove a video from the bundle. Videos and pages share
  // the same 4-item limit.
  const toggleSelect = useCallback(
    (videoId: string) => {
      setSelectedIds((prev) => {
        if (prev.includes(videoId)) return prev.filter((id) => id !== videoId);
        if (prev.length + selectedPageIds.length >= MAX_BUNDLE_ITEMS)
          return prev;
        return [...prev, videoId];
      });
    },
    [selectedPageIds.length],
  );

  // In build mode, add/remove a page from the bundle.
  const togglePageSelect = useCallback(
    (pageId: string) => {
      setSelectedPageIds((prev) => {
        if (prev.includes(pageId)) return prev.filter((id) => id !== pageId);
        if (prev.length + selectedIds.length >= MAX_BUNDLE_ITEMS) return prev;
        return [...prev, pageId];
      });
    },
    [selectedIds.length],
  );

  const exitBundle = useCallback(() => {
    setPhase("idle");
    setSelectedIds([]);
    setSelectedPageIds([]);
    setAckMessage(null);
    setCachedBundle(null);
    setPageTitle("");
    setNamingToken(null);
    setNamingIsPage(false);
  }, []);

  const handleCopyBundle = useCallback(async () => {
    if (totalSelected === 0) return;
    let url: string | null = null;
    let bundleToken: string | null = null;

    // Prefer the pre-minted URL for the current selection — synchronous, so
    // the clipboard write stays inside the user gesture.
    if (
      cachedBundle &&
      arraysEqual(cachedBundle.videoIds, selectedIds) &&
      arraysEqual(cachedBundle.pageIds, selectedPageIds)
    ) {
      url = cachedBundle.url;
      bundleToken = cachedBundle.token;
    } else {
      // Race: the selection changed faster than the pre-mint resolved. Await
      // the in-flight mint (or mint fresh) before copying.
      setCopyingBundle(true);
      try {
        let token: string | null = null;
        if (
          mintPromiseRef.current &&
          arraysEqual(mintIdsRef.current.videoIds, selectedIds) &&
          arraysEqual(mintIdsRef.current.pageIds, selectedPageIds)
        ) {
          token = await mintPromiseRef.current;
        }
        if (!token)
          token = await mintBundle({
            data: {
              videoIds: selectedIds,
              pageIds: selectedPageIds,
              contactId,
            },
          });
        if (token) {
          url = buildBundleShareUrl(token, window.location.origin);
          bundleToken = token;
        }
      } catch {
        toast({
          title: "Could not create link",
          description: "Something went wrong creating your bundle link.",
          variant: "destructive",
        });
        setCopyingBundle(false);
        return;
      } finally {
        setCopyingBundle(false);
      }
    }

    if (!url || !bundleToken) return;

    // Finalize the bundle token — clear the draft ref so the build-mode
    // cleanup effect never deletes it. It should persist in Videos Sent.
    preMintedTokenRef.current = null;
    setNamingToken(bundleToken);
    setNamingType("bundle");
    // Stage the bundle link for sharing. The share dialog opens only after
    // the rep saves or skips the recipient name in the naming phase.
    setPendingShareUrl(url);

    // Put THIS bundle's link on the clipboard now. Previously the button only
    // staged the URL and relied on the share dialog's Copy tile, so a rep who
    // clicked "Copy Bundle Link" and pasted straight into a text message
    // pasted whatever was copied last time — the previous recipient's bundle.
    // No success toast here: the bar itself moves straight on to the naming
    // step, so a "Bundle link copied" popup on top of it is just noise. Only
    // a failed clipboard write still needs to speak up.
    const copied = await copyText(url);
    if (!copied) {
      toast({
        title: "Couldn't copy automatically",
        description:
          "Use the Copy button in the share dialog to copy your bundle link.",
        variant: "destructive",
      });
    }

    setPhase("naming");
  }, [
    totalSelected,
    selectedIds,
    selectedPageIds,
    cachedBundle,
    mintBundle,
    toast,
    contactId,
  ]);

  // Save the page title on the just-copied link, then open the YouTube-style
  // share dialog (Text / Email / Copy). The dialog is the LAST step — it opens
  // only after the rep clicks Share here, and its own final screen is the one
  // place the recipient's name is asked for (once, not twice). Closing it
  // transitions to the acknowledgment phase.
  const openShareDialog = useCallback(async () => {
    const title = pageTitle.trim();
    const token = namingToken;
    const type = namingType;

    if (token && title) {
      try {
        await updateName({
          data: { token, pageType: type, title },
        });
      } catch {
        // fail open so user can still share
      }
    }

    if (pendingShareUrl) {
      setShareDialog({ url: pendingShareUrl, name: undefined });
    }
  }, [pageTitle, namingToken, namingType, updateName, pendingShareUrl]);

  // Called when the share dialog closes. The link has been shared/copied;
  // now transition to the acknowledgment phase and dismiss after a moment.
  const closeShareDialog = useCallback(() => {
    setShareDialog(null);
    const type = namingType;
    const label = bundleContentsLabel(selectedIds, selectedPageIds);
    setPhase("acknowledged");
    setAckMessage(
      namingIsPage && selectedIds.length === 0 && selectedPageIds.length === 1
        ? "Your page link has been copied."
        : type === "bundle"
          ? `Your ${label} bundle link has been copied.`
          : "Your single video link has been copied.",
    );
    setSelectedIds([]);
    setSelectedPageIds([]);
    setCachedBundle(null);
    setPageTitle("");
    setNamingToken(null);
    setNamingIsPage(false);
    setPendingShareUrl(null);
    dismissAfterAck();
  }, [namingType, namingIsPage, selectedIds, selectedPageIds, dismissAfterAck]);

  // "Yes" to the share dialog's last question: save the person as a contact and
  // attribute the link to them, so the send shows in both the Contact Manager
  // and Videos Sent. This is the only place the recipient's name is captured.
  const addShareContact = useCallback(
    async (name: string) => {
      const token = namingToken;
      const type = namingType;
      const trimmed = name.trim();
      if (!token || !trimmed) return;
      try {
        await attachContact({
          data: { token, pageType: type, name: trimmed },
        });
        toast({
          title: "Contact saved",
          description: `${trimmed} is now in your Contact Manager.`,
        });
      } catch {
        // The link was still shared — only the contact write failed.
        toast({
          title: "Could not save the contact",
          description:
            "Your link was shared. You can add them from the Contact Manager.",
          variant: "destructive",
        });
      }
    },
    [namingToken, namingType, attachContact, toast],
  );

  // "No" to the share dialog's last question: the member does not want this
  // person tracked. The link keeps working for whoever received it, but it is
  // marked untracked so it leaves no record in Videos Sent, and no contact is
  // created in the Contact Manager.
  const skipShareContact = useCallback(async () => {
    const token = namingToken;
    const type = namingType;
    if (!token) return;
    try {
      await markUntracked({ data: { token, pageType: type } });
    } catch {
      // fail open — the link was still shared
    }
  }, [namingToken, namingType, markUntracked]);

  // The share dialog's last screen. A share that is already tied to a saved
  // contact has nobody new to save, so it asks nothing.
  const shareContactPrompt = shareContactPromptFor({ contactId });

  return {
    phase,
    selectedIds,
    selectedPageIds,
    copyingBundle,
    ackMessage,
    /** Short "Link copied" confirmation shown centered in the footer bar. */
    copiedNotice,
    pageTitle,
    setPageTitle,
    startFromVideo,
    startFromPage,
    startBuildFromPage,
    declinePrompt,
    acceptPrompt,
    toggleSelect,
    togglePageSelect,
    exitBundle,
    handleCopyBundle,
    openShareDialog,
    shareDialog,
    closeShareDialog,
    /** "Add this person to your contacts?" — null when already a contact. */
    shareContactPrompt: shareContactPrompt
      ? {
          name: shareContactPrompt.name,
          onAddContact: addShareContact,
          onSkipContact: skipShareContact,
        }
      : null,
  };
};
