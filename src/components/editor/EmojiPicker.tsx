// Emoji picker for the rich-text editor toolbar.

import type { Editor } from "@tiptap/react";
import { useState } from "react";
import { Smile } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { EMOJIS } from "./editor-constants";

export function EmojiPicker({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Insert emoji"
          tabIndex={-1}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Smile className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3">
        <p className="mb-2 text-xs font-semibold text-foreground">Emoji</p>
        <div className="grid max-h-48 grid-cols-8 gap-1 overflow-y-auto">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                editor.chain().focus().insertContent(e).run();
                setOpen(false);
              }}
              className="flex h-7 w-7 items-center justify-center rounded text-base transition-transform hover:scale-110 hover:bg-muted"
            >
              {e}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
