import { describe, expect, it } from "vitest";
import {
  eventsForTrackedShares,
  trackedSharesOnly,
  trackedTokenSet,
} from "./share-visibility";

describe("trackedSharesOnly", () => {
  it("drops a send the member declined to save as a contact", () => {
    const rows = [
      { token: "kept", tracked: true },
      { token: "declined", tracked: false },
    ];
    expect(trackedSharesOnly(rows).map((r) => r.token)).toEqual(["kept"]);
  });

  it("keeps links that predate the flag", () => {
    const rows = [{ token: "legacy" }, { token: "legacy-null", tracked: null }];
    expect(trackedSharesOnly(rows).map((r) => r.token)).toEqual([
      "legacy",
      "legacy-null",
    ]);
  });
});

describe("eventsForTrackedShares", () => {
  it("leaves a declined send's views out of the totals", () => {
    // The dashboard filters the links first, then builds the token set.
    const tokens = trackedTokenSet(
      trackedSharesOnly([
        { token: "kept", tracked: true },
        { token: "declined", tracked: false },
      ]),
      [],
    );
    const events = [
      { share_token: "kept", event_type: "view" },
      { share_token: "declined", event_type: "view" },
      { share_token: "declined", event_type: "buy_click" },
    ];
    expect(
      eventsForTrackedShares(events, tokens).map((e) => e.share_token),
    ).toEqual(["kept"]);
  });
});
