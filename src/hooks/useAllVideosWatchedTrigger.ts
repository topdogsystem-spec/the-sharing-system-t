import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { triggerAllVideosWatched } from "@/lib/workflow-trigger.functions";
import { getAllDistinctVideoIds } from "@/components/videoCategories";

// Fires the all-videos-watched workflow trigger the moment the signed-in
// member's watched set covers every distinct video in the library. The server
// function is idempotent (fires once per member), and the ref guard avoids
// repeat calls within a single session.
export const useAllVideosWatchedTrigger = (watched: Set<string>) => {
  const trigger = useServerFn(triggerAllVideosWatched);
  const attemptedRef = useRef(false);

  useEffect(() => {
    if (attemptedRef.current) return;
    const allIds = getAllDistinctVideoIds();
    if (allIds.length === 0) return;
    if (!allIds.every((id) => watched.has(id))) return;
    attemptedRef.current = true;
    void trigger();
  }, [watched, trigger]);
};
