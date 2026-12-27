// The Orders tab of a contact's engagement panel.
//
// Two halves:
//   - the order details the member keeps (client number, first and last order
//     dates, how many orders, autoship) — saved automatically a moment after
//     they stop typing, so there is no button to forget;
//   - a dated log of the individual orders they record by hand: the "Add order"
//     button opens a date + items box, and each recorded order can be removed.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { CalendarDays, Check, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import {
  addContactOrder,
  deleteContactOrder,
  saveContactOrderInfo,
} from "@/lib/contacts.functions";
import type { ContactOrder, ContactWithStats } from "@/lib/contact-types";
import {
  CLIENT_ID_DIGITS,
  daysBetween,
  earlierOrderDate,
  incrementOrderCount,
  isBeyondToday,
  laterOrderDate,
  orderCadence,
  sanitizeClientId,
} from "@/lib/order-fields";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

type OrderInfo = {
  clientId: string;
  firstOrderDate: string;
  lastOrderDate: string;
  totalOrders: string;
  autoship: boolean | null;
};

const infoOf = (contact: ContactWithStats): OrderInfo => ({
  clientId: contact.clientId ?? "",
  firstOrderDate: contact.firstOrderDate ?? "",
  lastOrderDate: contact.lastOrderDate ?? "",
  totalOrders: contact.totalOrders === null ? "" : String(contact.totalOrders),
  autoship: contact.autoship,
});

/** Today as "YYYY-MM-DD" — read on the client so SSR never disagrees. */
const todayIso = () => new Date().toISOString().slice(0, 10);

/** How long after the last keystroke the details are written. */
const AUTOSAVE_DELAY_MS = 700;

export function ContactOrdersPanel({
  contact,
  onChanged,
}: {
  contact: ContactWithStats;
  onChanged: () => void;
}) {
  const saveInfo = useServerFn(saveContactOrderInfo);
  const addOrderFn = useServerFn(addContactOrder);
  const removeOrderFn = useServerFn(deleteContactOrder);

  const [info, setInfo] = useState<OrderInfo>(() => infoOf(contact));
  // What the server already holds, so "dirty" means "typed but not yet saved".
  const [savedInfo, setSavedInfo] = useState<OrderInfo>(() => infoOf(contact));
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const [orders, setOrders] = useState<ContactOrder[]>(contact.orders);
  // The add-order box stays folded until the member asks for it.
  const [addOpen, setAddOpen] = useState(false);
  const [orderDate, setOrderDate] = useState("");
  const [items, setItems] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // `onChanged` is an inline arrow in the parent, so it changes identity on
  // every render. Keep it in a ref so the autosave timer is not restarted by
  // an unrelated re-render.
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  }, [onChanged]);

  // Switching contacts loads that contact's saved details. A background
  // refresh — the autosave reloading the list — only refreshes the recorded
  // orders: rewriting the fields would wipe what is being typed mid-word, and
  // on a phone it moves the page under the member.
  const loadedContactId = useRef(contact.id);
  useEffect(() => {
    if (loadedContactId.current !== contact.id) {
      loadedContactId.current = contact.id;
      const next = infoOf(contact);
      setInfo(next);
      setSavedInfo(next);
    }
    setOrders(contact.orders);
  }, [contact.id, contact.orders]);

  // The new-order date starts at today, set after mount so the server and the
  // browser never render different dates.
  useEffect(() => {
    setOrderDate((current) => current || todayIso());
  }, []);

  const dirty = JSON.stringify(info) !== JSON.stringify(savedInfo);

  // How often this client orders and when the next order is due, recomputed as
  // the member types. Only meaningful once all three numbers are in.
  const cadence = useMemo(() => {
    const total =
      info.totalOrders.trim() === "" ? null : Number(info.totalOrders);
    return orderCadence({
      firstOrderDate: info.firstOrderDate || null,
      lastOrderDate: info.lastOrderDate || null,
      totalOrders: total !== null && Number.isFinite(total) ? total : null,
    });
  }, [info.firstOrderDate, info.lastOrderDate, info.totalOrders]);

  // Today, read on the client so the date pickers and the "due in" note agree.
  const today = todayIso();
  const datesEntered = Boolean(
    info.firstOrderDate && info.lastOrderDate && info.totalOrders.trim() !== "",
  );
  const dueInDays = cadence ? daysBetween(today, cadence.nextOrderDate) : null;
  const frequencyLabel = !cadence
    ? null
    : cadence.averageDays === 0
      ? "same day"
      : `every ${cadence.averageDays} ${
          cadence.averageDays === 1 ? "day" : "days"
        }`;
  const dueNote =
    dueInDays === null
      ? null
      : dueInDays === 0
        ? "due today"
        : dueInDays > 0
          ? `in ${dueInDays} ${dueInDays === 1 ? "day" : "days"}`
          : `${Math.abs(dueInDays)} ${
              Math.abs(dueInDays) === 1 ? "day" : "days"
            } overdue`;

  const persist = useCallback(
    async (next: OrderInfo) => {
      setSaveState("saving");
      try {
        const result = await saveInfo({
          data: {
            contactId: contact.id,
            clientId: next.clientId.trim() || null,
            firstOrderDate: next.firstOrderDate || null,
            lastOrderDate: next.lastOrderDate || null,
            totalOrders:
              next.totalOrders.trim() === "" ? null : Number(next.totalOrders),
            autoship: next.autoship,
          },
        });
        if (!result.ok) {
          setSaveState("idle");
          toast.error("Could not save the order details.");
          return;
        }
        setSavedInfo(next);
        setSaveState("saved");
        onChangedRef.current();
      } catch {
        setSaveState("idle");
        toast.error("Could not save the order details.");
      }
    },
    [contact.id, saveInfo],
  );

  // Autosave: a short pause after the last edit writes the details, so the
  // member never has to remember a Save button.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!dirty) return;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void persist(info);
    }, AUTOSAVE_DELAY_MS);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [dirty, info, persist]);

  // Leaving a field writes straight away rather than waiting out the pause.
  const flush = () => {
    if (!dirty) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    void persist(info);
  };

  // "Saved" fades back to nothing so the row stays quiet.
  useEffect(() => {
    if (saveState !== "saved") return;
    const timer = setTimeout(() => setSaveState("idle"), 2200);
    return () => clearTimeout(timer);
  }, [saveState]);

  const addOrder = async () => {
    if (!orderDate || !items.trim()) return;
    setAdding(true);
    try {
      const result = await addOrderFn({
        data: { contactId: contact.id, orderDate, items: items.trim() },
      });
      if (!result.ok || !result.order) {
        toast.error("Could not add that order.");
        return;
      }
      const added = result.order as ContactOrder;
      setOrders((current) =>
        [added, ...current].sort((a, b) =>
          b.orderDate.localeCompare(a.orderDate),
        ),
      );
      // The order just recorded counts towards the client's history: the order
      // count goes up by one, and the first / last order dates stretch to cover
      // it, so the average frequency and the projected next order re-adjust on
      // their own (the autosave then writes all of it). A future-dated order
      // only moves the count — the two date fields never sit ahead of today.
      const dated = !isBeyondToday(added.orderDate, todayIso());
      setInfo((current) => ({
        ...current,
        totalOrders: incrementOrderCount(current.totalOrders),
        firstOrderDate: dated
          ? earlierOrderDate(current.firstOrderDate, added.orderDate)
          : current.firstOrderDate,
        lastOrderDate: dated
          ? laterOrderDate(current.lastOrderDate, added.orderDate)
          : current.lastOrderDate,
      }));
      setItems("");
      setAddOpen(false);
      toast.success("Order added");
      onChangedRef.current();
    } catch {
      toast.error("Could not add that order.");
    } finally {
      setAdding(false);
    }
  };

  const removeOrder = async (orderId: string) => {
    setRemovingId(orderId);
    try {
      const result = await removeOrderFn({ data: { orderId } });
      if (!result.ok) {
        toast.error("Could not remove that order.");
        return;
      }
      setOrders((current) => current.filter((o) => o.id !== orderId));
      onChangedRef.current();
    } catch {
      toast.error("Could not remove that order.");
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Order details the member keeps. Wide screens put every field on one
          row; narrow screens pair them up. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-[minmax(0,1fr)_140px_140px_100px_auto] lg:items-end">
        <div className="col-span-2 space-y-1.5 sm:col-span-1">
          <Label htmlFor={`orders-${contact.id}-client-id`}>Client ID #</Label>
          {/* Digits only, capped at eight: the field cannot hold anything a
              Life's Abundance ID would not. */}
          <Input
            id={`orders-${contact.id}-client-id`}
            value={info.clientId}
            onChange={(e) =>
              setInfo((current) => ({
                ...current,
                clientId: sanitizeClientId(e.target.value),
              }))
            }
            onBlur={flush}
            placeholder="8-digit ID"
            inputMode="numeric"
            maxLength={CLIENT_ID_DIGITS}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`orders-${contact.id}-first`}>First order</Label>
          <Input
            id={`orders-${contact.id}-first`}
            type="date"
            value={info.firstOrderDate}
            onChange={(e) =>
              setInfo((current) => ({
                ...current,
                firstOrderDate: e.target.value,
              }))
            }
            onBlur={flush}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`orders-${contact.id}-last`}>Last order</Label>
          {/* A last order cannot sit in the future, so the picker stops at
              today. */}
          <Input
            id={`orders-${contact.id}-last`}
            type="date"
            value={info.lastOrderDate}
            max={today}
            onChange={(e) =>
              setInfo((current) => ({
                ...current,
                lastOrderDate: e.target.value,
              }))
            }
            onBlur={flush}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`orders-${contact.id}-total`}>Total orders</Label>
          <Input
            id={`orders-${contact.id}-total`}
            type="number"
            inputMode="numeric"
            min={0}
            value={info.totalOrders}
            onChange={(e) =>
              setInfo((current) => ({
                ...current,
                totalOrders: e.target.value,
              }))
            }
            onBlur={flush}
            placeholder="0"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Autoship</Label>
          <RadioGroup
            value={info.autoship === null ? "" : info.autoship ? "yes" : "no"}
            onValueChange={(next) =>
              setInfo((current) => ({
                ...current,
                autoship: next === "yes" ? true : next === "no" ? false : null,
              }))
            }
            className="flex h-9 items-center gap-4"
          >
            {/* Clicking the chosen answer again clears it, so an answer given
                by mistake can be taken back (same as the contact-type radios). */}
            <label
              htmlFor={`orders-${contact.id}-autoship-yes`}
              onClick={() => {
                if (info.autoship === true)
                  setInfo((current) => ({ ...current, autoship: null }));
              }}
              className="flex cursor-pointer items-center gap-1.5 text-sm"
            >
              <RadioGroupItem
                value="yes"
                id={`orders-${contact.id}-autoship-yes`}
              />
              Yes
            </label>
            <label
              htmlFor={`orders-${contact.id}-autoship-no`}
              onClick={() => {
                if (info.autoship === false)
                  setInfo((current) => ({ ...current, autoship: null }));
              }}
              className="flex cursor-pointer items-center gap-1.5 text-sm"
            >
              <RadioGroupItem
                value="no"
                id={`orders-${contact.id}-autoship-no`}
              />
              No
            </label>
          </RadioGroup>
        </div>
      </div>

      {/* What the three numbers add up to: how often this client orders and
          when the next order is due. A plain sentence, once they are filled in. */}
      {cadence ? (
        <p className="text-xs text-muted-foreground">
          Average order frequency{" "}
          <span className="font-semibold text-foreground">
            {frequencyLabel}
          </span>
          . Estimated next order{" "}
          <span className="font-semibold text-foreground">
            {format(
              new Date(`${cadence.nextOrderDate}T00:00:00`),
              "MMM d, yyyy",
            )}
          </span>
          {dueNote ? ` (${dueNote})` : ""}.
        </p>
      ) : (
        datesEntered && (
          <p className="text-xs text-muted-foreground">
            Add at least 2 total orders to estimate the average frequency.
          </p>
        )
      )}

      {/* Add order opens the date + items box; the details themselves save on
          their own, so this row is just the button and a quiet status. */}
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={addOpen ? "secondary" : "default"}
          onClick={() => setAddOpen((open) => !open)}
          aria-expanded={addOpen}
        >
          {addOpen ? (
            <X className="mr-1.5 h-4 w-4" />
          ) : (
            <Plus className="mr-1.5 h-4 w-4" />
          )}
          {addOpen ? "Close" : "Add order"}
        </Button>
        {saveState === "saving" && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Saving…
          </span>
        )}
        {saveState === "saved" && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Saved
          </span>
        )}
      </div>

      {/* The add-order box, revealed by the button above. */}
      {addOpen && (
        <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
          <div className="grid gap-2 sm:grid-cols-[170px_minmax(0,1fr)_auto] sm:items-start">
            <div className="space-y-1.5">
              <Label htmlFor={`orders-${contact.id}-date`}>Order date</Label>
              <Input
                id={`orders-${contact.id}-date`}
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`orders-${contact.id}-items`}>Items</Label>
              <Textarea
                id={`orders-${contact.id}-items`}
                value={items}
                onChange={(e) => setItems(e.target.value)}
                rows={2}
                maxLength={2000}
                placeholder="What they ordered — one item per line"
              />
            </div>
            <Button
              size="sm"
              className="sm:self-end"
              onClick={() => void addOrder()}
              disabled={adding || !orderDate || !items.trim()}
            >
              {adding ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Plus className="mr-1.5 h-4 w-4" />
              )}
              Save order
            </Button>
          </div>
        </div>
      )}

      {/* Recorded orders: a date and the items, laid out side by side so a long
          history reads as a row of cards instead of one tall column. Two per row
          on a phone, three once there is room, and every card grows to share its
          row evenly — so a row always runs edge to edge, with no dead space left
          beside the last card. */}
      <div>
        <h5 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Recorded orders
        </h5>
        {orders.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
            No orders recorded yet.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex min-w-0 grow basis-[calc(50%-0.3rem)] items-start justify-between gap-1.5 rounded-lg border border-border/60 bg-card px-2.5 py-2 sm:basis-[calc(33.333%-0.4rem)]"
              >
                <div className="flex min-w-0 items-start gap-1.5">
                  <CalendarDays
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="whitespace-nowrap text-xs font-semibold">
                      {order.orderDate
                        ? format(
                            new Date(`${order.orderDate}T00:00:00`),
                            "MMM d, yyyy",
                          )
                        : "No date"}
                    </p>
                    <p
                      className="line-clamp-2 break-words text-xs text-muted-foreground"
                      title={order.items}
                    >
                      {order.items}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void removeOrder(order.id)}
                  disabled={removingId === order.id}
                  className={cn(
                    "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50",
                  )}
                  aria-label="Remove this order"
                  title="Remove this order"
                >
                  {removingId === order.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
