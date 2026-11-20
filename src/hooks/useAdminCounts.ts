// Polls the admin support counts (new waiting tickets + unread admin chat
// messages) for the Admin link badge in the header.
//
// Uses TanStack Query with a short refresh interval so the badge stays
// current. Only runs for signed-in admins — pass the effective admin flag
// so the query is disabled for non-admins (the server function throws
// "Forbidden: admin access required" otherwise).

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminGetSupportCounts } from "@/lib/support.functions";

export function useAdminCounts(enabled: boolean = true) {
  const fetchCounts = useServerFn(adminGetSupportCounts);

  const { data } = useQuery<{ newTickets: number; chatCount: number }>({
    queryKey: ["admin-counts"],
    queryFn: () => fetchCounts(),
    enabled,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    gcTime: 60_000,
  });

  const total = (data?.newTickets ?? 0) + (data?.chatCount ?? 0);
  return {
    total,
    newTickets: data?.newTickets ?? 0,
    chatCount: data?.chatCount ?? 0,
  };
}
