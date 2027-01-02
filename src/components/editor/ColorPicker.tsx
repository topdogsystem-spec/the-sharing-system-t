// Text-colour picker for the rich-text editor toolbar: preset swatches plus a
// custom colour input and a reset.

import type { Editor } from "@tiptap/react";
import { Palette } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PRESET_COLORS } from "./editor-constants";

export function ColorPicker({ editor }: { editor: Editor }) {
  const currentColor = editor.getAttributes("textStyle").color || "";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Text color"
          tabIndex={-1}
          className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Palette className="h-4 w-4 text-foreground" />
          <span
            className="h-3 w-3 rounded-full border border-border"
            style={{ backgroundColor: currentColor || "currentColor" }}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3">
        <p className="mb-2 text-xs font-semibold text-foreground">Text color</p>
        <div className="mb-3 grid grid-cols-5 gap-1.5">
          {PRESET_COLORS.filter((c) => c.value).map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              onClick={() => editor.chain().focus().setColor(c.value).run()}
              className="h-7 w-7 rounded-md border border-border transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-primary"
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
        <div className="flex items-center gap-2 border-t border-border pt-2">
          <input
            type="color"
            value={currentColor || "#000000"}
            onChange={(e) =>
              editor.chain().focus().setColor(e.target.value).run()
            }
            className="h-7 w-8 cursor-pointer rounded border border-border bg-transparent p-0"
            title="Custom color picker"
          />
          <button
            type="button"
            onClick={() => editor.chain().focus().unsetColor().run()}
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            Reset color
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
