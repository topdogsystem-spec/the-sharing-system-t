import { describe, expect, it } from "vitest";
import { ResizableImage } from "./ResizableImageExtension";

// An image in an article is a block node, so centering it cannot be done with
// `text-align` on a surrounding paragraph — the alignment is stored on the
// image itself and rendered as auto side margins. That is what makes a
// centered image center in the published article, not just in the editor.
const textAlignAttr = () => {
  const attrs = ResizableImage.config.addAttributes?.call({
    parent: () => ({}),
  } as never) as Record<
    string,
    {
      default: unknown;
      renderHTML: (attrs: Record<string, unknown>) => Record<string, string>;
      parseHTML: (el: unknown) => unknown;
    }
  >;
  return attrs.textAlign;
};

describe("ResizableImage alignment", () => {
  it("renders a centered image with auto side margins", () => {
    const out = textAlignAttr().renderHTML({ textAlign: "center" });
    expect(out["data-align"]).toBe("center");
    expect(out.style).toContain("margin-left: auto");
    expect(out.style).toContain("margin-right: auto");
  });

  it("renders a right-aligned image pushed to the right edge", () => {
    const out = textAlignAttr().renderHTML({ textAlign: "right" });
    expect(out["data-align"]).toBe("right");
    expect(out.style).toContain("margin-left: auto");
    expect(out.style).toContain("margin-right: 0");
  });

  it("leaves an unaligned image untouched", () => {
    expect(textAlignAttr().renderHTML({ textAlign: null })).toEqual({});
  });

  it("reads the alignment back out of saved HTML", () => {
    const el = {
      getAttribute: (name: string) => (name === "data-align" ? "center" : null),
      style: {},
    };
    expect(textAlignAttr().parseHTML(el)).toBe("center");
  });

  it("defaults to no alignment", () => {
    expect(textAlignAttr().default).toBeNull();
  });
});
