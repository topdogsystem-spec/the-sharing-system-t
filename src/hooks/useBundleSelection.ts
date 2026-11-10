import { useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { mintShareBundle } from "@/lib/share-bundles.functions";
import { buildBundleShareUrl } from "@/lib/productLinks";

// Admin-only multi-video bundle selection. A rep picks up to 4 videos across
// the library, then copies a single share link that opens a carousel page
// where each slide has its own Buy Now button credited to them.
export const MAX_BUNDLE_VIDEOS = 4;

export const useBundleSelection = (toast: any) => {
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copyingBundle, setCopyingBundle] = useState(false);
  const mintBundle = useServerFn(mintShareBundle);

  const toggleSelect = useCallback((videoId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(videoId)) return prev.filter((id) => id !== videoId);
      if (prev.length >= MAX_BUNDLE_VIDEOS) return prev;
      return [...prev, videoId];
    });
  }, []);

  const enterSelectMode = useCallback(() => setSelectMode(true), []);
  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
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
        exitSelectMode();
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
  }, [selectedIds, mintBundle, toast, exitSelectMode]);

  return {
    selectMode,
    selectedIds,
    copyingBundle,
    toggleSelect,
    enterSelectMode,
    exitSelectMode,
    handleCopyBundle,
  };
};
