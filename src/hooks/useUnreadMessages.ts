// Polls the unread admin-reply count for the Messages badge in the header.
//
// Uses TanStack Query with a short refresh interval so the badge stays
// current without hammering the server. Only runs for signed-in users.

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyUnreadCount } from "@/lib/support.functions";
import { supabase } from "@/integrations/supabase/client";

export function useUnreadMessages() {
  const fetchUnread = useServerFn(getMyUnreadCount);

  const { data } = useQuery<number>({
    queryKey: ["unread-messages"],
    queryFn: () => fetchUnread(),
    enabled: !!supabase,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    gcTime: 60_000,
  });

  return data ?? 0;
}
