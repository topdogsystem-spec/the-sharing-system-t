import { describe, expect, it } from "vitest";

import { aggregateShareEvents, type ShareEventRow } from "./contact-engagement";

const NOW = "2026-12-31T12:00:00.000Z";

const view = (
  token: string,
  visitor: string | null,
  device: string | null,
): ShareEventRow => ({
  share_token: token,
  event_type: "view",
  visitor_id: visitor,
  youtube_id: null,
  watch_pct: null,
  device,
  occurred_at: NOW,
});

const link = (token: string, contactId: string) => ({
  token,
  contact_id: contactId,
});

describe("aggregateShareEvents device census", () => {
  it("counts one viewer per device, not one per page view", () => {
    const { deviceViewersByContact } = aggregateShareEvents(
      [view("t1", "v1", "mobile"), view("t1", "v1", "mobile")],
      { tokens: [link("t1", "c1")], bundles: [] },
    );
    expect(deviceViewersByContact.get("c1")?.get("mobile")?.size).toBe(1);
  });

  it("separates people by the device they opened the share on", () => {
    const { deviceViewersByContact } = aggregateShareEvents(
      [
        view("t1", "v1", "mobile"),
        view("t1", "v2", "mobile"),
        view("t1", "v3", "desktop"),
      ],
      { tokens: [link("t1", "c1")], bundles: [] },
    );
    const census = deviceViewersByContact.get("c1");
    expect(census?.get("mobile")?.size).toBe(2);
    expect(census?.get("desktop")?.size).toBe(1);
  });

  it("counts a person once across every link sent to the same contact", () => {
    const { deviceViewersByContact } = aggregateShareEvents(
      [view("t1", "v1", "mobile"), view("t2", "v1", "mobile")],
      {
        tokens: [link("t1", "c1")],
        bundles: [link("t2", "c1")],
      },
    );
    expect(deviceViewersByContact.get("c1")?.get("mobile")?.size).toBe(1);
  });

  it("leaves older views with no device out of the census", () => {
    const { deviceViewersByContact } = aggregateShareEvents(
      [view("t1", null, null), view("t1", "v1", "mobile")],
      { tokens: [link("t1", "c1")], bundles: [] },
    );
    const census = deviceViewersByContact.get("c1");
    expect(census?.has("unknown")).toBe(false);
    expect(census?.get("mobile")?.size).toBe(1);
  });

  it("does not count a click as a device view", () => {
    const click: ShareEventRow = {
      ...view("t1", "v1", "mobile"),
      event_type: "buy_click",
    };
    const { deviceViewersByContact } = aggregateShareEvents([click], {
      tokens: [link("t1", "c1")],
      bundles: [],
    });
    expect(deviceViewersByContact.size).toBe(0);
  });
});
