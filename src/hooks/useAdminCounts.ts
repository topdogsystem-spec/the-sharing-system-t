// Polls the admin support counts (new waiting tickets + unread admin chat
// messages), pending video submissions, and admin video comments for the
// Admin link badge in the header.
//
// Uses TanStack Query with a short refresh interval so the badge stays
// current. Only runs for signed-in admins — pass the effective admin flag
// so the query is disabled for non-admins (the server function throws
// "Forbidden: admin access required" otherwise).

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminGetSupportCounts } from "@/lib/support.functions";
import {
  adminGetAdminCommentCount,
  adminGetPendingVideoCount,
} from "@/lib/video-submissions.functions";

export function useAdminCounts(enabled: boolean = true) {
  const fetchCounts = useServerFn(adminGetSupportCounts);
  const fetchPendingVideos = useServerFn(adminGetPendingVideoCount);
  const fetchAdminComments = useServerFn(adminGetAdminCommentCount);

  const { data } = useQuery<{
    newTickets: number;
    chatCount: number;
    memberReplies: number;
  }>({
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

  // Total Admin Comments across every submission — alerts the admin that a
  // comment has been left on a video.
  const { data: adminCommentsData } = useQuery<number>({
    queryKey: ["admin-video-comments"],
    queryFn: () => fetchAdminComments(),
    enabled,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    gcTime: 60_000,
  });

  const pendingVideos = pendingVideosData ?? 0;
  const adminComments = adminCommentsData ?? 0;
  const newTickets = data?.newTickets ?? 0;
  const chatCount = data?.chatCount ?? 0;
  // Member follow-up replies this admin has not opened yet — a member
  // answering an existing ticket raises this even though the ticket's status
  // stays "assigned", so it needs its own count.
  const memberReplies = data?.memberReplies ?? 0;
  const total =
    newTickets + chatCount + pendingVideos + adminComments + memberReplies;
  return {
    total,
    newTickets,
    chatCount,
    memberReplies,
    pendingVideos,
    adminComments,
  };
}
