// Custom TipTap Image extension with a drag-to-resize handle.
// Replaces the default Image extension so inserted images can be resized
// inline by dragging the bottom-right handle. The width is stored as a
// node attribute and rendered as an inline style so it persists in the
// saved HTML and renders at the chosen size in read-only views.
import Image from "@tiptap/extension-image";
import {
  ReactNodeViewRenderer,
  NodeViewWrapper,
  type NodeViewProps,
} from "@tiptap/react";
import { useRef } from "react";

function ResizableImageView({
  node,
  updateAttributes,
  selected,
}: NodeViewProps) {
  const { src, width } = node.attrs as { src: string; width: number | null };
  const imgRef = useRef<HTMLImageElement>(null);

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
    <NodeViewWrapper className="group relative my-2 inline-block max-w-full">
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
        className={`absolute -bottom-1.5 -right-1.5 h-4 w-4 cursor-se-resize rounded-full border-2 border-primary bg-white shadow transition-opacity ${
          selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        }`}
        title="Drag to resize"
      />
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
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView);
  },
});
