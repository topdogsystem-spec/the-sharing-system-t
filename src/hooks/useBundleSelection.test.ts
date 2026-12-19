// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  mintShareBundle: vi.fn(),
  updateShareRecipientName: vi.fn(),
  deleteShareToken: vi.fn(),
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
});
