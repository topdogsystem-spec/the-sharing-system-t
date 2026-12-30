import { describe, expect, it } from "vitest";
import { shareContactPromptFor } from "./share-contact-prompt";

describe("shareContactPromptFor", () => {
  it("asks nothing when the link is already tied to a saved contact", () => {
    expect(
      shareContactPromptFor({ contactId: "contact-1", recipientName: "Tony" }),
    ).toBeNull();
  });

  it("prefills the name typed into the share footer", () => {
    expect(shareContactPromptFor({ recipientName: "  Tony  Smith " })).toEqual({
      name: "Tony Smith",
    });
  });

  it("still asks when no name was typed, so one can be entered", () => {
    expect(shareContactPromptFor({ recipientName: "" })).toEqual({ name: "" });
    expect(shareContactPromptFor({})).toEqual({ name: "" });
  });
});
