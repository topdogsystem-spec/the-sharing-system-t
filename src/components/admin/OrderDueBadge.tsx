// A small nudge on a contact card: this client's next order is projected within
// the week — or has already slipped past its projected date.
//
// "Today" is read after mount so the server and the browser never render
// different dates; the badge simply appears once the page is live.

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { ShoppingBag } from "lucide-react";

import type { ContactRecord } from "@/lib/contact-types";
import { isOrderDueSoon, upcomingOrder } from "@/lib/order-fields";
import { cn } from "@/lib/utils";

type OrderFields = Pick<
  ContactRecord,
  "firstOrderDate" | "lastOrderDate" | "totalOrders"
>;

export function OrderDueBadge({
  contact,
  className,
}: {
  contact: OrderFields;
  className?: string;
}) {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
  }, []);

  if (!today) return null;

  const upcoming = upcomingOrder({
    firstOrderDate: contact.firstOrderDate,
    lastOrderDate: contact.lastOrderDate,
    totalOrders: contact.totalOrders,
    todayIso: today,
  });
  if (!upcoming || !isOrderDueSoon(upcoming)) return null;

  const when = format(
    new Date(`${upcoming.nextOrderDate}T00:00:00`),
    "MMM d, yyyy",
  );
  const days = Math.abs(upcoming.daysAway);
  const label =
    upcoming.daysAway < 0
      ? `Overdue ${days}d`
      : upcoming.daysAway === 0
        ? "Due today"
        : `Due in ${upcoming.daysAway}d`;
  const title =
    upcoming.daysAway < 0
      ? `Next order was projected for ${when} — ${days} ${
          days === 1 ? "day" : "days"
        } overdue`
      : upcoming.daysAway === 0
        ? `Next order is projected for today (${when})`
        : `Next order is projected for ${when} — ${upcoming.daysAway} ${
            upcoming.daysAway === 1 ? "day" : "days"
          } away`;

  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-order-due-border bg-order-due px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-order-due-foreground",
        className,
      )}
    >
      <ShoppingBag className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}
