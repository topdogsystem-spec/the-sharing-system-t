// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  mintShareBundle: vi.fn(),
  updateShareRecipientName: vi.fn(),
  deleteShareToken: vi.fn(),
  addShareToContacts: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/share-bundles.functions", () => ({
  mintShareBundle: mocks.mintShareBundle,
}));
vi.mock("@/lib/share-tokens.functions", () => ({
  updateShareRecipientName: mocks.updateShareRecipientName,
  deleteShareToken: mocks.deleteShareToken,
  addShareToContacts: mocks.addShareToContacts,
}));

import { useBundleSelection } from "./useBundleSelection";

const writeText = vi.fn();

const startBundle = (result: {
  current: ReturnType<typeof useBundleSelection>;
}) => {
  act(() => result.current.startFromVideo("videoA", "singleToken", "Video A"));
  act(() => result.current.acceptPrompt());
};

describe("useBundleSelection clipboard", () => {
  beforeEach(() => {
    writeText.mockReset();
    writeText.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    mocks.mintShareBundle.mockReset();
    mocks.deleteShareToken.mockReset();
    mocks.deleteShareToken.mockResolvedValue(undefined);
    mocks.updateShareRecipientName.mockReset();
    mocks.updateShareRecipientName.mockResolvedValue(undefined);
    mocks.addShareToContacts.mockReset();
    mocks.addShareToContacts.mockResolvedValue({ contactId: "contact-1" });
  });

  it("copies the new bundle's link instead of leaving the previous recipient's on the clipboard", async () => {
    mocks.mintShareBundle
      .mockResolvedValueOnce("BUNDLE_ONE")
      .mockResolvedValueOnce("BUNDLE_TWO");

    const { result } = renderHook(() => useBundleSelection(vi.fn()));

    // First bundle, shared with Jon.
    startBundle(result);
    await waitFor(() => expect(result.current.phase).toBe("build"));
    act(() => result.current.setPageTitle("Hey Jon, watch this"));
    await act(async () => {
      await result.current.handleCopyBundle();
    });
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("/b/BUNDLE_ONE"),
    );

    // The rep finishes with Jon and builds a fresh bundle for Anna.
    act(() => result.current.closeShareDialog());
    startBundle(result);
    await waitFor(() => expect(result.current.phase).toBe("build"));
    await act(async () => {
      await result.current.handleCopyBundle();
    });

    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("/b/BUNDLE_TWO"),
    );
    expect(writeText).not.toHaveBeenLastCalledWith(
      expect.stringContaining("/b/BUNDLE_ONE"),
    );
  });

  it("starts a new bundle with an empty recipient name and page title", async () => {
    mocks.mintShareBundle.mockResolvedValue("BUNDLE_ONE");

    const { result } = renderHook(() => useBundleSelection(vi.fn()));

    startBundle(result);
    await waitFor(() => expect(result.current.phase).toBe("build"));
    act(() => result.current.setPageTitle("Hey Jon, watch this"));
    act(() => result.current.setRecipientName("Jon"));
    await act(async () => {
      await result.current.handleCopyBundle();
    });

    // Abandon the naming step without closing the share dialog, then start
    // the next bundle — the old recipient must not carry over.
    act(() => result.current.exitBundle());
    startBundle(result);

    expect(result.current.pageTitle).toBe("");
    expect(result.current.recipientName).toBe("");
  });

  it("asks before saving the recipient as a contact instead of saving one automatically", async () => {
    mocks.mintShareBundle.mockResolvedValue("BUNDLE_ONE");

    const { result } = renderHook(() => useBundleSelection(vi.fn()));

    startBundle(result);
    await waitFor(() => expect(result.current.phase).toBe("build"));
    act(() => result.current.setRecipientName("Tony"));
    await act(async () => {
      await result.current.handleCopyBundle();
    });
    await act(async () => {
      await result.current.submitName();
    });

    // Naming the recipient only labels the link — no contact is created.
    expect(mocks.addShareToContacts).not.toHaveBeenCalled();
    expect(result.current.shareContactPrompt).toEqual({
      name: "Tony",
      onAddContact: expect.any(Function),
      onSkipContact: expect.any(Function),
    });

    // "Yes" on the dialog's last screen is what saves them.
    await act(async () => {
      await result.current.shareContactPrompt?.onAddContact("Tony");
    });
    expect(mocks.addShareToContacts).toHaveBeenCalledWith({
      data: { token: "BUNDLE_ONE", pageType: "bundle", name: "Tony" },
    });
  });

  it("drops the recipient's name when the member declines to save them", async () => {
    mocks.mintShareBundle.mockResolvedValue("BUNDLE_ONE");

    const { result } = renderHook(() => useBundleSelection(vi.fn()));

    startBundle(result);
    await waitFor(() => expect(result.current.phase).toBe("build"));
    act(() => result.current.setRecipientName("Tony"));
    await act(async () => {
      await result.current.handleCopyBundle();
    });
    await act(async () => {
      await result.current.submitName();
    });

    // "No thanks" on the dialog's last screen: no contact, and the name typed
    // into the footer is cleared so the send never reads as a saved contact in
    // Videos Sent.
    await act(async () => {
      await result.current.shareContactPrompt?.onSkipContact?.();
    });
    expect(mocks.addShareToContacts).not.toHaveBeenCalled();
    expect(mocks.updateShareRecipientName).toHaveBeenCalledWith({
      data: { token: "BUNDLE_ONE", pageType: "bundle", recipientName: "" },
    });
  });

  it("asks nothing when the link already belongs to a saved contact", async () => {
    mocks.mintShareBundle.mockResolvedValue("BUNDLE_ONE");

    const { result } = renderHook(() =>
      useBundleSelection(vi.fn(), { id: "contact-1", name: "Tony" }),
    );

    startBundle(result);
    await waitFor(() => expect(result.current.phase).toBe("build"));
    await act(async () => {
      await result.current.handleCopyBundle();
    });
    await act(async () => {
      await result.current.submitName();
    });

    expect(result.current.shareContactPrompt).toBeNull();
  });
});
