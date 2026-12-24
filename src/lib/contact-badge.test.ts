import { describe, expect, it } from "vitest";
import { badgeTierFor } from "./contact-types";

const plain = { isClient: false, isFieldRep: false };
const client = { isClient: true, isFieldRep: false };
const rep = { isClient: false, isFieldRep: true };
const both = { isClient: true, isFieldRep: true };

describe("badgeTierFor", () => {
  it("shows the heat tier while no status is set", () => {
    expect(badgeTierFor({ tier: "hot", ...plain })).toBe("hot");
    expect(badgeTierFor({ tier: "warm", ...plain })).toBe("warm");
    expect(badgeTierFor({ tier: "cool", ...plain })).toBe("cool");
    expect(badgeTierFor({ tier: "cold", ...plain })).toBe("cold");
  });

  it("shows CLIENT once the client flag is set, whatever the heat", () => {
    expect(badgeTierFor({ tier: "hot", ...client })).toBe("client");
    expect(badgeTierFor({ tier: "warm", ...client })).toBe("client");
    expect(badgeTierFor({ tier: "cool", ...client })).toBe("client");
    expect(badgeTierFor({ tier: "cold", ...client })).toBe("client");
  });

  it("shows REP once the field rep flag is set, whatever the heat", () => {
    expect(badgeTierFor({ tier: "hot", ...rep })).toBe("rep");
    expect(badgeTierFor({ tier: "cold", ...rep })).toBe("rep");
  });

  it("lets the field rep flag supersede the client flag", () => {
    expect(badgeTierFor({ tier: "hot", ...both })).toBe("rep");
    expect(badgeTierFor({ tier: "cold", ...both })).toBe("rep");
  });
});
