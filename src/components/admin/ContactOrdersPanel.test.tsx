// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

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
    fireEvent.change(clientIdField(), { target: { value: "100388889" } });
    expect(clientIdField().value).toBe("100388889");

    // The autosave reloads the contact list: same contact, fresh object, and the
    // server still holds the value from before this keystroke.
    rerender(
      <ContactOrdersPanel
        contact={contact({ updatedAt: "2026-12-01T00:05:00Z" })}
        onChanged={() => {}}
      />,
    );

    expect(clientIdField().value).toBe("100388889");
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
