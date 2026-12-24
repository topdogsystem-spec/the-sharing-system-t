// The Orders tab of a contact's engagement panel.
//
// Two halves:
//   - the order details the member types in (client number, first and last
//     order dates, how many orders, autoship) — saved with one button;
//   - a dated log of the individual orders they record by hand: pick a date,
//     type the items, add it. Each recorded order can be removed again.

import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { CalendarDays, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  addContactOrder,
  deleteContactOrder,
  saveContactOrderInfo,
} from "@/lib/contacts.functions";
import type { ContactOrder, ContactWithStats } from "@/lib/contact-types";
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
  const [savingInfo, setSavingInfo] = useState(false);
  const [orders, setOrders] = useState<ContactOrder[]>(contact.orders);
  const [orderDate, setOrderDate] = useState("");
  const [items, setItems] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Switching contacts, or a refresh landing, reloads what is saved.
  useEffect(() => {
    setInfo(infoOf(contact));
    setOrders(contact.orders);
  }, [contact.id, contact.updatedAt, contact.orders]);

  // The new-order date starts at today, set after mount so the server and the
  // browser never render different dates.
  useEffect(() => {
    setOrderDate((current) => current || todayIso());
  }, []);

  const dirty = JSON.stringify(info) !== JSON.stringify(infoOf(contact));

  const save = async () => {
    setSavingInfo(true);
    try {
      const result = await saveInfo({
        data: {
          contactId: contact.id,
          clientId: info.clientId.trim() || null,
          firstOrderDate: info.firstOrderDate || null,
          lastOrderDate: info.lastOrderDate || null,
          totalOrders:
            info.totalOrders.trim() === "" ? null : Number(info.totalOrders),
          autoship: info.autoship,
        },
      });
      if (!result.ok) {
        toast.error("Could not save the order details.");
        return;
      }
      toast.success("Order details saved");
      onChanged();
    } catch {
      toast.error("Could not save the order details.");
    } finally {
      setSavingInfo(false);
    }
  };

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
      setOrders((current) =>
        [result.order as ContactOrder, ...current].sort((a, b) =>
          b.orderDate.localeCompare(a.orderDate),
        ),
      );
      setItems("");
      toast.success("Order added");
      onChanged();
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
      onChanged();
    } catch {
      toast.error("Could not remove that order.");
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Order details the member keeps by hand. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 space-y-1.5 sm:col-span-1">
          <Label htmlFor={`orders-${contact.id}-client-id`}>Client ID #</Label>
          <Input
            id={`orders-${contact.id}-client-id`}
            value={info.clientId}
            onChange={(e) =>
              setInfo((current) => ({ ...current, clientId: e.target.value }))
            }
            placeholder="Life's Abundance ID"
            maxLength={80}
          />
        </div>
        <div className="col-span-2 space-y-1.5 sm:col-span-1">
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
            placeholder="0"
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
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`orders-${contact.id}-last`}>Last order</Label>
          <Input
            id={`orders-${contact.id}-last`}
            type="date"
            value={info.lastOrderDate}
            onChange={(e) =>
              setInfo((current) => ({
                ...current,
                lastOrderDate: e.target.value,
              }))
            }
          />
        </div>
      </div>

      {/* Autoship and the save button share one row. */}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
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
            className="flex h-8 items-center gap-4"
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

        <div className="flex items-center gap-2">
          <Button size="sm" onClick={save} disabled={savingInfo || !dirty}>
            {savingInfo && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Save Client Details
          </Button>
          {dirty && !savingInfo && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setInfo(infoOf(contact))}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Recorded orders: a date and the items, one row each. */}
      <div>
        <h5 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Recorded orders
        </h5>
        <div className="space-y-2 rounded-lg border border-border/60 bg-muted/30 p-3">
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
              variant="outline"
              className="sm:self-end"
              onClick={() => void addOrder()}
              disabled={adding || !orderDate || !items.trim()}
            >
              {adding ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Plus className="mr-1.5 h-4 w-4" />
              )}
              Add order
            </Button>
          </div>
        </div>

        {orders.length === 0 ? (
          <p className="mt-2 rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
            No orders recorded yet.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-border/60 bg-card px-3 py-2"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <CalendarDays
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">
                      {order.orderDate
                        ? format(
                            new Date(`${order.orderDate}T00:00:00`),
                            "MMM d, yyyy",
                          )
                        : "No date"}
                    </p>
                    <p className="whitespace-pre-line break-words text-xs text-muted-foreground">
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
