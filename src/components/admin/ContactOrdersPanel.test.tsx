// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

// Vitest runs without globals here, so Testing Library's automatic cleanup is
// not registered and one test's DOM would leak into the next.
afterEach(cleanup);

// The panel calls three server functions. None of them may reach the network in
// a test, and `useServerFn` is identity so the mocks are what actually run.
vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/contacts.functions", () => ({
  saveContactOrderInfo: vi.fn(async () => ({ ok: true })),
  addContactOrder: vi.fn(async () => ({ ok: true, order: null })),
  deleteContactOrder: vi.fn(async () => ({ ok: true })),
}));

import type { ContactWithStats } from "@/lib/contact-types";
import { addContactOrder } from "@/lib/contacts.functions";
import { ContactOrdersPanel } from "./ContactOrdersPanel";

const contact = (over: Partial<ContactWithStats> = {}): ContactWithStats =>
  ({
    id: "contact-1",
    firstName: "Dana",
    lastName: "Whitfield",
    email: null,
    phone: null,
    addressLine1: null,
    addressLine2: null,
    city: null,
    state: null,
    postalCode: null,
    notes: null,
    isClient: false,
    isFieldRep: false,
    clientId: "10038888",
    firstOrderDate: null,
    lastOrderDate: null,
    totalOrders: null,
    autoship: null,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    stats: {
      linksSent: 0,
      pageViews: 0,
      buyClicks: 0,
      learnMoreClicks: 0,
      completions: 0,
      uniqueVisitors: 0,
      purchased: false,
      lastActivityAt: null,
    },
    score: 0,
    tier: "cold",
    history: [],
    orders: [],
    ...over,
  }) as ContactWithStats;

const clientIdField = () =>
  screen.getByLabelText("Client ID #") as HTMLInputElement;

describe("ContactOrdersPanel background refresh", () => {
  it("keeps what is being typed when the list reloads mid-edit", () => {
    const { rerender } = render(
      <ContactOrdersPanel contact={contact()} onChanged={() => {}} />,
    );
    fireEvent.change(clientIdField(), { target: { value: "10038887" } });
    expect(clientIdField().value).toBe("10038887");

    // The autosave reloads the contact list: same contact, fresh object, and the
    // server still holds the value from before this keystroke.
    rerender(
      <ContactOrdersPanel
        contact={contact({ updatedAt: "2026-12-01T00:05:00Z" })}
        onChanged={() => {}}
      />,
    );

    expect(clientIdField().value).toBe("10038887");
  });

  it("loads the saved details when a different contact is opened", () => {
    const { rerender } = render(
      <ContactOrdersPanel contact={contact()} onChanged={() => {}} />,
    );
    fireEvent.change(clientIdField(), { target: { value: "999" } });

    rerender(
      <ContactOrdersPanel
        contact={contact({ id: "contact-2", clientId: "55512345" })}
        onChanged={() => {}}
      />,
    );

    expect(clientIdField().value).toBe("55512345");
  });
});

describe("ContactOrdersPanel order fields", () => {
  it("keeps the Client ID # to eight digits", () => {
    render(<ContactOrdersPanel contact={contact()} onChanged={() => {}} />);
    fireEvent.change(clientIdField(), { target: { value: "1003888899" } });
    expect(clientIdField().value).toBe("10038888");
  });

  it("stops the last order date at today", () => {
    render(<ContactOrdersPanel contact={contact()} onChanged={() => {}} />);
    const lastOrder = screen.getByLabelText("Last order") as HTMLInputElement;
    expect(lastOrder.max).toBe(new Date().toISOString().slice(0, 10));
  });

  it("shows the average frequency and the projected next order", () => {
    render(
      <ContactOrdersPanel
        contact={contact({
          firstOrderDate: "2026-01-01",
          lastOrderDate: "2026-03-01",
          totalOrders: 5,
        })}
        onChanged={() => {}}
      />,
    );
    expect(screen.getByText("every 15 days")).toBeTruthy();
    expect(screen.getByText("Mar 16, 2026")).toBeTruthy();
  });

  it("asks for a second order before estimating a frequency", () => {
    render(
      <ContactOrdersPanel
        contact={contact({
          firstOrderDate: "2026-01-01",
          lastOrderDate: "2026-01-01",
          totalOrders: 1,
        })}
        onChanged={() => {}}
      />,
    );
    expect(
      screen.getByText(/Add at least 2 total orders to estimate/),
    ).toBeTruthy();
  });
});

describe("ContactOrdersPanel recorded orders", () => {
  const recordOrder = async (orderDate: string) => {
    fireEvent.click(screen.getByRole("button", { name: /Add order/i }));
    fireEvent.change(screen.getByLabelText("Order date"), {
      target: { value: orderDate },
    });
    fireEvent.change(screen.getByLabelText("Items"), {
      target: { value: "Bag of treats" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save order/i }));
  };

  const lastOrderField = () =>
    screen.getByLabelText("Last order") as HTMLInputElement;

  it("moves the Last order date to the order just recorded", async () => {
    vi.mocked(addContactOrder).mockResolvedValueOnce({
      ok: true,
      order: {
        id: "order-1",
        orderDate: "2026-06-01",
        items: "Bag of treats",
        createdAt: "2026-06-01T00:00:00Z",
      },
    } as never);

    render(
      <ContactOrdersPanel
        contact={contact({ lastOrderDate: "2026-01-01" })}
        onChanged={() => {}}
      />,
    );

    await recordOrder("2026-06-01");

    await waitFor(() => expect(lastOrderField().value).toBe("2026-06-01"));
  });

  it("leaves the Last order date alone when the order is older", async () => {
    vi.mocked(addContactOrder).mockResolvedValueOnce({
      ok: true,
      order: {
        id: "order-2",
        orderDate: "2025-11-01",
        items: "Bag of treats",
        createdAt: "2025-11-01T00:00:00Z",
      },
    } as never);

    render(
      <ContactOrdersPanel
        contact={contact({ lastOrderDate: "2026-06-01" })}
        onChanged={() => {}}
      />,
    );

    await recordOrder("2025-11-01");

    await waitFor(() => expect(screen.getByText("Nov 1, 2025")).toBeTruthy());
    expect(lastOrderField().value).toBe("2026-06-01");
  });
});
