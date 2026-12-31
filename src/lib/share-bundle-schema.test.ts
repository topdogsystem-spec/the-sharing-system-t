import { describe, expect, it } from "vitest";
import { bundleMessageSchema } from "@/lib/share-bundle-schema";
import { BUNDLE_MESSAGE_LIMIT } from "@/lib/bundle-message";

// The bundle message is capped at 100 characters — the footer's counter and the
// server validators must agree on that number.
describe("bundle message limit", () => {
  it("is 100 characters", () => {
    expect(BUNDLE_MESSAGE_LIMIT).toBe(100);
  });

  it("accepts a message of exactly 100 characters", () => {
    const message = "a".repeat(100);
    expect(bundleMessageSchema.safeParse(message).success).toBe(true);
  });

  it("rejects a message of 101 characters", () => {
    const message = "a".repeat(101);
    expect(bundleMessageSchema.safeParse(message).success).toBe(false);
  });
});
