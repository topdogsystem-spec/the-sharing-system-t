import { describe, expect, it } from "vitest";
import { sortContacts } from "./contact-sort";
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

const names = (list: ContactWithStats[]) => list.map((c) => c.firstName);

// A hot prospect, a cold client and a cold field rep.
const hotProspect = make("Hot", { score: 90, tier: "hot" });
const coldClient = make("Client", { score: 2, isClient: true });
const coldRep = make("Rep", { score: 1, isFieldRep: true });

describe("sortContacts", () => {
  it("orders by heat for the default sort", () => {
    expect(
      names(sortContacts([coldClient, hotProspect, coldRep], "hot")),
    ).toEqual(["Hot", "Client", "Rep"]);
  });

  it("sorts by name when asked", () => {
    expect(
      names(sortContacts([coldRep, coldClient, hotProspect], "name")),
    ).toEqual(["Client", "Hot", "Rep"]);
  });

  it("puts the most recently touched contact first", () => {
    const old = make("Old", {
      stats: {
        linksSent: 0,
        pageViews: 0,
        buyClicks: 0,
        learnMoreClicks: 0,
        completions: 0,
        uniqueVisitors: 0,
        purchased: false,
        lastActivityAt: "2026-01-01T00:00:00.000Z",
      },
    });
    const fresh = make("Fresh", {
      stats: {
        linksSent: 0,
        pageViews: 0,
        buyClicks: 0,
        learnMoreClicks: 0,
        completions: 0,
        uniqueVisitors: 0,
        purchased: false,
        lastActivityAt: "2026-12-20T00:00:00.000Z",
      },
    });
    expect(names(sortContacts([old, fresh], "recent"))).toEqual([
      "Fresh",
      "Old",
    ]);
  });
});
