import { describe, expect, it } from "vitest";
import { matchesContactType } from "./contact-filter";
import type { ContactWithStats } from "./contact-types";

/** A contact with sensible defaults; override only what a test cares about. */
const make = (
  firstName: string,
  over: Partial<ContactWithStats> = {},
): ContactWithStats =>
  ({
    id: firstName,
    firstName,
    lastName: "",
    email: null,
    phone: null,
    addressLine1: null,
    addressLine2: null,
    city: null,
    state: null,
    postalCode: null,
    notes: null,
    repId: null,
    isClient: false,
    isFieldRep: false,
    clientId: null,
    firstOrderDate: null,
    lastOrderDate: null,
    totalOrders: null,
    autoship: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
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

const prospect = make("Prospect", { score: 90, tier: "hot" });
const client = make("Client", { isClient: true });
const rep = make("Rep", { isFieldRep: true });
const both = make("Both", { isClient: true, isFieldRep: true });

describe("matchesContactType", () => {
  it("keeps everyone under All contacts", () => {
    for (const contact of [prospect, client, rep, both]) {
      expect(matchesContactType(contact, "all")).toBe(true);
    }
  });

  it("shows only prospects under Prospects", () => {
    expect(matchesContactType(prospect, "prospect")).toBe(true);
    expect(matchesContactType(client, "prospect")).toBe(false);
    expect(matchesContactType(rep, "prospect")).toBe(false);
  });

  it("shows only clients under Clients", () => {
    expect(matchesContactType(client, "client")).toBe(true);
    expect(matchesContactType(prospect, "client")).toBe(false);
    expect(matchesContactType(rep, "client")).toBe(false);
  });

  it("shows only field reps under Field reps", () => {
    expect(matchesContactType(rep, "rep")).toBe(true);
    expect(matchesContactType(prospect, "rep")).toBe(false);
    expect(matchesContactType(client, "rep")).toBe(false);
  });

  it("counts a field rep who also bought as a field rep only", () => {
    expect(matchesContactType(both, "rep")).toBe(true);
    expect(matchesContactType(both, "client")).toBe(false);
    expect(matchesContactType(both, "prospect")).toBe(false);
  });
});
