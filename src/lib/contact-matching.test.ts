import { describe, expect, it } from "vitest";
import {
  matchContactIdByName,
  normalizeContactName,
  splitContactName,
  type ContactNameRow,
} from "./contact-matching";

const rows: ContactNameRow[] = [
  { id: "a", first_name: "Tony", last_name: "" },
  { id: "b", first_name: "Tony", last_name: "Smith" },
  { id: "c", first_name: "Nancy", last_name: "Westphal" },
  { id: "d", first_name: "Pam", last_name: "" },
  { id: "e", first_name: "Pam", last_name: "" },
];

describe("normalizeContactName", () => {
  it("collapses whitespace and case", () => {
    expect(normalizeContactName("  Tony   Smith ")).toBe("tony smith");
  });
});

describe("splitContactName", () => {
  it("splits a first name from the rest", () => {
    expect(splitContactName("Tony Smith")).toEqual({
      first: "Tony",
      last: "Smith",
    });
  });

  it("leaves the last name blank for a single name", () => {
    expect(splitContactName("Tony")).toEqual({ first: "Tony", last: "" });
  });
});

describe("matchContactIdByName", () => {
  it("matches a full name regardless of case and spacing", () => {
    expect(matchContactIdByName(rows, "  nancy   westphal ")).toBe("c");
  });

  it("matches a unique first name", () => {
    expect(matchContactIdByName(rows, "Nancy")).toBe("c");
  });

  it("does not merge two contacts that share a first name", () => {
    expect(matchContactIdByName(rows, "Pam")).toBeNull();
  });

  it("returns null for a name nobody has saved", () => {
    expect(matchContactIdByName(rows, "Bree")).toBeNull();
  });

  it("returns null for a blank name", () => {
    expect(matchContactIdByName(rows, "   ")).toBeNull();
  });
});
