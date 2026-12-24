import { describe, expect, it } from "vitest";
import { isInSortGroup, sortContacts } from "./contact-sort";
import type { ContactWithStats } from "./contact-types";

/** A contact with sensible defaults; override only what a test cares about. */
const make = (
  firstName: string,
  over: Partial<ContactWithStats> = {},
): ContactWithStats => ({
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
});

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

  it("lifts a client above a hotter prospect", () => {
    expect(names(sortContacts([hotProspect, coldClient], "client"))).toEqual([
      "Client",
      "Hot",
    ]);
  });

  it("does not count a field rep as a client", () => {
    // The rep is hotter than the client, but "Clients first" leads with the
    // client and leaves the rep in the heat-ordered remainder.
    const hotRep = make("Rep", { score: 80, tier: "hot", isFieldRep: true });
    expect(names(sortContacts([hotRep, coldClient], "client"))).toEqual([
      "Client",
      "Rep",
    ]);
  });

  it("lifts a field rep above a hotter client", () => {
    const hotClient = make("Client", {
      score: 80,
      tier: "hot",
      isClient: true,
    });
    expect(names(sortContacts([hotClient, coldRep], "rep"))).toEqual([
      "Rep",
      "Client",
    ]);
  });

  it("does not count a client as a field rep", () => {
    const hotClient = make("Client", {
      score: 80,
      tier: "hot",
      isClient: true,
    });
    expect(names(sortContacts([hotClient, coldRep], "rep"))).toEqual([
      "Rep",
      "Client",
    ]);
    expect(isInSortGroup(hotClient, "rep")).toBe(false);
    expect(isInSortGroup(hotClient, "client")).toBe(true);
  });

  it("keeps the heat order behind the leading group", () => {
    const warm = make("Warm", { score: 40, tier: "warm" });
    const cool = make("Cool", { score: 12, tier: "cool" });
    expect(names(sortContacts([cool, warm, coldClient], "client"))).toEqual([
      "Client",
      "Warm",
      "Cool",
    ]);
  });

  it("sorts by name when asked", () => {
    expect(
      names(sortContacts([coldRep, coldClient, hotProspect], "name")),
    ).toEqual(["Client", "Hot", "Rep"]);
  });
});
