import { describe, expect, it } from "vitest";
import { badgeTierFor } from "./contact-types";

const stats = (purchased: boolean) => ({ purchased });

describe("badgeTierFor", () => {
  it("shows the heat tier while no sale is recorded", () => {
    expect(badgeTierFor({ tier: "hot", stats: stats(false) })).toBe("hot");
    expect(badgeTierFor({ tier: "warm", stats: stats(false) })).toBe("warm");
    expect(badgeTierFor({ tier: "cool", stats: stats(false) })).toBe("cool");
    expect(badgeTierFor({ tier: "cold", stats: stats(false) })).toBe("cold");
  });

  it("shows CLIENT once a purchase is recorded, whatever the heat", () => {
    expect(badgeTierFor({ tier: "hot", stats: stats(true) })).toBe("client");
    expect(badgeTierFor({ tier: "warm", stats: stats(true) })).toBe("client");
    expect(badgeTierFor({ tier: "cool", stats: stats(true) })).toBe("client");
    expect(badgeTierFor({ tier: "cold", stats: stats(true) })).toBe("client");
  });
});
