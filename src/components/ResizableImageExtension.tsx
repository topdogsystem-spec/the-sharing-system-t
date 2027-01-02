// Custom TipTap Image extension with a drag-to-resize handle and alignment.
// Replaces the default Image extension so inserted images can be resized
// inline by dragging the bottom-right handle, and centered (or pushed right)
// inside the article. The width and alignment are stored as node attributes
// and rendered as inline styles so they persist in the saved HTML and render
// the same way in read-only views.
import Image from "@tiptap/extension-image";
import {
  ReactNodeViewRenderer,
  NodeViewWrapper,
  type NodeViewProps,
} from "@tiptap/react";
import { useRef } from "react";

export type ImageAlign = "left" | "center" | "right";

const isAlign = (value: unknown): value is ImageAlign =>
  value === "left" || value === "center" || value === "right";

// An image is a block-level node in the article, so `text-align` on a
// surrounding paragraph cannot move it — margins do the work in saved HTML.
const ALIGN_STYLE: Record<ImageAlign, string> = {
  left: "display: block; margin-left: 0; margin-right: auto",
  center: "display: block; margin-left: auto; margin-right: auto",
  right: "display: block; margin-left: auto; margin-right: 0",
};

function ResizableImageView({
  node,
  updateAttributes,
  selected,
}: NodeViewProps) {
  const { src, width, textAlign } = node.attrs as {
    src: string;
    width: number | null;
    textAlign: string | null;
  };
  const imgRef = useRef<HTMLImageElement>(null);
  const align: ImageAlign = isAlign(textAlign) ? textAlign : "left";

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = imgRef.current?.offsetWidth ?? 300;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      const next = Math.max(40, Math.round(startWidth + dx));
      updateAttributes({ width: next });
    };
    const onUp = () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  };

  return (
    <NodeViewWrapper
      className="group relative my-2 flex max-w-full"
      style={{
        justifyContent:
          align === "center"
            ? "center"
            : align === "right"
              ? "flex-end"
              : "flex-start",
      }}
      data-align={align}
    >
      <span
        className={`relative inline-block max-w-full rounded-lg ${
          selected
            ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
            : ""
        }`}
      >
        <img
          ref={imgRef}
          src={src}
          alt=""
          draggable={false}
          style={{ width: width ? `${width}px` : "auto", maxWidth: "100%" }}
          className="block h-auto rounded-lg"
        />
        <div
          onMouseDown={startResize}
          className={`absolute -bottom-1.5 -right-1.5 h-4 w-4 cursor-se-resize rounded-full border-2 border-primary bg-card shadow transition-opacity ${
            selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
          title="Drag to resize"
        />
      </span>
    </NodeViewWrapper>
  );
}

export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => {
          const w = el.getAttribute("width");
          if (w) return parseInt(w, 10) || null;
          const styleW = (el as HTMLElement).style?.width;
          if (styleW) return parseInt(styleW, 10) || null;
          return null;
        },
        renderHTML: (attrs) => {
          if (!attrs.width) return {};
          return { style: `width: ${attrs.width}px` };
        },
      },
      textAlign: {
        default: null,
        parseHTML: (el) => {
          const attr = el.getAttribute("data-align");
          if (isAlign(attr)) return attr;
          const styleAlign = (el as HTMLElement).style?.textAlign;
          return isAlign(styleAlign) ? styleAlign : null;
        },
        renderHTML: (attrs) => {
          const align = attrs.textAlign;
          if (!isAlign(align)) return {};
          return { "data-align": align, style: ALIGN_STYLE[align] };
        },
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView);
  },
});
