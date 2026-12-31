// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

// The dialog copies through the clipboard helper and hides the Text option on
// devices that cannot text. Both are stubbed so the test only exercises the
// step order.
vi.mock("@/lib/clipboard", () => ({ copyText: vi.fn(async () => true) }));
vi.mock("@/hooks/useCanText", () => ({ useCanText: () => false }));

import { ShareDialog } from "./ShareDialog";

afterEach(cleanup);

describe("ShareDialog contact step", () => {
  it("asks whether to save the person as a contact once a share option is picked", async () => {
    const onAddContact = vi.fn(async () => {});
    const onOpenChange = vi.fn();

    render(
      <ShareDialog
        open
        onOpenChange={onOpenChange}
        url="https://example.com/b/abc123"
        contactPrompt={{ name: "Tony", onAddContact }}
      />,
    );

    // Screen 1: how to send the link.
    expect(screen.getByText("Share this video")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /copy/i }));

    // Screen 2: the contact question, prefilled with the name typed earlier.
    const nameInput = (await screen.findByLabelText(
      "Their name",
    )) as HTMLInputElement;
    expect(nameInput.value).toBe("Tony");

    fireEvent.click(screen.getByRole("button", { name: /add to contacts/i }));

    await waitFor(() => expect(onAddContact).toHaveBeenCalledWith("Tony"));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("closes without saving a contact when the member declines", async () => {
    const onAddContact = vi.fn(async () => {});
    const onSkipContact = vi.fn(async () => {});
    const onOpenChange = vi.fn();

    render(
      <ShareDialog
        open
        onOpenChange={onOpenChange}
        url="https://example.com/b/abc123"
        contactPrompt={{ name: "Tony", onAddContact, onSkipContact }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /copy/i }));
    await screen.findByLabelText("Their name");

    fireEvent.click(screen.getByRole("button", { name: /no thanks/i }));

    // Declining drops the name typed earlier in the flow, so the send never
    // reads as a saved contact in Videos Sent.
    await waitFor(() => expect(onSkipContact).toHaveBeenCalled());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onAddContact).not.toHaveBeenCalled();
  });

  it("does not drop the name once the person was saved as a contact", async () => {
    const onAddContact = vi.fn(async () => {});
    const onSkipContact = vi.fn(async () => {});
    const onOpenChange = vi.fn();

    render(
      <ShareDialog
        open
        onOpenChange={onOpenChange}
        url="https://example.com/b/abc123"
        contactPrompt={{ name: "Tony", onAddContact, onSkipContact }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /copy/i }));
    await screen.findByLabelText("Their name");
    fireEvent.click(screen.getByRole("button", { name: /add to contacts/i }));

    await waitFor(() => expect(onAddContact).toHaveBeenCalledWith("Tony"));
    expect(onSkipContact).not.toHaveBeenCalled();
  });

  it("ends on the share options when the link already belongs to a contact", async () => {
    render(
      <ShareDialog
        open
        onOpenChange={vi.fn()}
        url="https://example.com/b/abc123"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /copy/i }));

    expect(screen.queryByLabelText("Their name")).toBeNull();
  });

  it("keeps the copy note visible on the contact screen", async () => {
    render(
      <ShareDialog
        open
        onOpenChange={vi.fn()}
        url="https://example.com/b/abc123"
        contactPrompt={{ name: "Tony", onAddContact: vi.fn(async () => {}) }}
      />,
    );

    // Copying jumps straight to the contact question, so the note telling the
    // member the link is on their device must travel with them.
    fireEvent.click(screen.getByRole("button", { name: /copy/i }));
    await screen.findByLabelText("Their name");

    expect(screen.getByText(/now saved on this device/i)).toBeTruthy();
  });
});
