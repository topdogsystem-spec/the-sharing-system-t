import { describe, expect, it } from "vitest";
import { byLatestActivity, latestActivityAt } from "./support-activity";

describe("latestActivityAt", () => {
  it("returns the newest of the supplied timestamps", () => {
    expect(
      latestActivityAt(
        "2026-12-01T10:00:00.000Z",
        "2026-12-14T09:30:00.000Z",
        "2026-12-10T12:00:00.000Z",
      ),
    ).toBe("2026-12-14T09:30:00.000Z");
  });

  it("ignores missing and invalid values", () => {
    expect(
      latestActivityAt(
        null,
        undefined,
        "not-a-date",
        "2026-12-03T00:00:00.000Z",
      ),
    ).toBe("2026-12-03T00:00:00.000Z");
  });
});

describe("byLatestActivity", () => {
  it("sorts a ticket a member just replied to above an older one", () => {
    const tickets = [
      { id: "old", lastActivityAt: "2026-12-02T08:00:00.000Z" },
      { id: "replied", lastActivityAt: "2026-12-15T11:00:00.000Z" },
      { id: "middle", lastActivityAt: "2026-12-09T08:00:00.000Z" },
    ];
    expect(tickets.sort(byLatestActivity).map((t) => t.id)).toEqual([
      "replied",
      "middle",
      "old",
    ]);
  });
});
