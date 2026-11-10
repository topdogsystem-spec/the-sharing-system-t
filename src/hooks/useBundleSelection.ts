import { useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { mintShareBundle } from "@/lib/share-bundles.functions";
import { buildBundleShareUrl } from "@/lib/productLinks";

// Admin-only multi-video bundle selection, reworked around the Copy Page
// button. Instead of a dedicated "Select Videos" toggle, the flow is:
//
//  1. Admin clicks Copy Page on a video → a footer prompt appears asking
//     "Would you like to choose more videos for your shareable page?".
//  2. "No" → the prompt dismisses and the single-video link is copied as-is.
//  3. "Yes" → enters "build" mode. The first video is already in the bundle;
//     clicking Copy Page on additional cards adds them (up to 4). The footer
//     then shows a Copy Bundle Link button to finalize a /b/<token> page.
//
// The hook exposes a small state machine: `idle` → `prompt` → `build`.
export const MAX_BUNDLE_VIDEOS = 4;

export type BundlePhase = "idle" | "prompt" | "build";

export const useBundleSelection = (toast: any) => {
  const [phase, setPhase] = useState<BundlePhase>("idle");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copyingBundle, setCopyingBundle] = useState(false);
  const mintBundle = useServerFn(mintShareBundle);

  // Called when the admin clicks Copy Page on a video while idle. Seeds the
  // bundle with that video and shows the "choose more?" prompt.
  const startFromVideo = useCallback((videoId: string) => {
    setSelectedIds([videoId]);
    setPhase("prompt");
  }, []);

  // "No" on the prompt: dismiss it. The caller is responsible for copying the
  // single-video link (the original Copy Page behavior).
  const declinePrompt = useCallback(() => {
    setPhase("idle");
    setSelectedIds([]);
  }, []);

  // "Yes" on the prompt: enter build mode. The seeded video stays selected.
  const acceptPrompt = useCallback(() => {
    setPhase("build");
  }, []);

  // In build mode, add/remove a video from the bundle (max 4).
  const toggleSelect = useCallback((videoId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(videoId)) return prev.filter((id) => id !== videoId);
      if (prev.length >= MAX_BUNDLE_VIDEOS) return prev;
      return [...prev, videoId];
    });
  }, []);

  const exitBundle = useCallback(() => {
    setPhase("idle");
    setSelectedIds([]);
  }, []);

  const handleCopyBundle = useCallback(async () => {
    if (selectedIds.length === 0) return;
    setCopyingBundle(true);
    try {
      const token = await mintBundle({ data: { videoIds: selectedIds } });
      const url = buildBundleShareUrl(token, window.location.origin);
      let success = false;
      try {
        await navigator.clipboard.writeText(url);
        success = true;
      } catch {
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
      }
      if (success) {
        toast({
          title: "Bundle link copied!",
          description: `Your ${selectedIds.length}-video share link has been copied.`,
        });
        exitBundle();
      } else {
        toast({
          title: "Copy failed",
          description: "Please copy the link manually.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Could not create link",
        description: "Something went wrong creating your bundle link.",
        variant: "destructive",
      });
    } finally {
      setCopyingBundle(false);
    }
  }, [selectedIds, mintBundle, toast, exitBundle]);

  return {
    phase,
    selectedIds,
    copyingBundle,
    startFromVideo,
    declinePrompt,
    acceptPrompt,
    toggleSelect,
    exitBundle,
    handleCopyBundle,
  };
};
