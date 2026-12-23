import { describe, expect, it } from "vitest";

import { formatPhoneInput } from "./phone";

describe("formatPhoneInput", () => {
  it("adds the dashes as the digits are typed", () => {
    expect(formatPhoneInput("5")).toBe("5");
    expect(formatPhoneInput("555")).toBe("555");
    expect(formatPhoneInput("5551")).toBe("555-1");
    expect(formatPhoneInput("555123")).toBe("555-123");
    expect(formatPhoneInput("5551234")).toBe("555-123-4");
    expect(formatPhoneInput("5551234567")).toBe("555-123-4567");
  });

  it("reformats a pasted number that uses other separators", () => {
    expect(formatPhoneInput("(555) 123 4567")).toBe("555-123-4567");
    expect(formatPhoneInput("555.123.4567")).toBe("555-123-4567");
    expect(formatPhoneInput("1-555-123-4567")).toBe("555-123-4567");
  });

  it("leaves an international number exactly as typed", () => {
    expect(formatPhoneInput("+44 20 7946 0958")).toBe("+44 20 7946 0958");
  });

  it("stops at ten digits", () => {
    expect(formatPhoneInput("55512345678999")).toBe("555-123-4567");
  });

  it("returns an empty string for empty input", () => {
    expect(formatPhoneInput("")).toBe("");
    expect(formatPhoneInput("   ")).toBe("");
  });
});
