// Polls the count of unseen admin notes on the member's video submissions,
// powering the badge on the Submit a Video nav item. Mirrors the
// useUnreadMessages hook: short refresh interval, window-focus refetch.

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyUnseenVideoNotesCount } from "@/lib/video-submissions.functions";
import { supabase } from "@/integrations/supabase/client";

export function useUnseenVideoNotes() {
  const fetchUnseen = useServerFn(getMyUnseenVideoNotesCount);

  const { data } = useQuery<number>({
    queryKey: ["unseen-video-notes"],
    queryFn: () => fetchUnseen(),
    enabled: !!supabase,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    gcTime: 60_000,
  });

  return data ?? 0;
}
