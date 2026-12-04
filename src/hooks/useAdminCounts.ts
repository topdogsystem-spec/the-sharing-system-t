// Polls the admin support counts (new waiting tickets + unread admin chat
// messages) plus pending video submissions for the Admin link badge in the
// header.
//
// Uses TanStack Query with a short refresh interval so the badge stays
// current. Only runs for signed-in admins — pass the effective admin flag
// so the query is disabled for non-admins (the server function throws
// "Forbidden: admin access required" otherwise).

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminGetSupportCounts } from "@/lib/support.functions";
import { adminGetPendingVideoCount } from "@/lib/video-submissions.functions";

export function useAdminCounts(enabled: boolean = true) {
  const fetchCounts = useServerFn(adminGetSupportCounts);
  const fetchPendingVideos = useServerFn(adminGetPendingVideoCount);

  const { data } = useQuery<{ newTickets: number; chatCount: number }>({
    queryKey: ["admin-counts"],
    queryFn: () => fetchCounts(),
    enabled,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    gcTime: 60_000,
  });

  const { data: pendingVideosData } = useQuery<number>({
    queryKey: ["admin-pending-videos"],
    queryFn: () => fetchPendingVideos(),
    enabled,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    gcTime: 60_000,
  });

  const pendingVideos = pendingVideosData ?? 0;
  const newTickets = data?.newTickets ?? 0;
  const chatCount = data?.chatCount ?? 0;
  const total = newTickets + chatCount + pendingVideos;
  return {
    total,
    newTickets,
    chatCount,
    pendingVideos,
  };
}
