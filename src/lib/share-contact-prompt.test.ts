import { describe, expect, it } from "vitest";
import { shareContactPromptFor } from "./share-contact-prompt";

describe("shareContactPromptFor", () => {
  it("asks nothing when the link is already tied to a saved contact", () => {
    expect(shareContactPromptFor({ contactId: "contact-1" })).toBeNull();
  });

  it("asks for the name on the dialog's last screen, starting blank", () => {
    // The footer no longer asks for the recipient's name, so the dialog's own
    // field is the only place it is entered — and it always starts empty.
    expect(shareContactPromptFor({})).toEqual({ name: "" });
    expect(shareContactPromptFor({ contactId: null })).toEqual({ name: "" });
  });
});
