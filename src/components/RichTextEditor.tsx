// Rich-text WYSIWYG editor built on TipTap for composing announcements, blog
// articles and support replies. The formatting toolbar lives in
// components/editor/RichTextToolbar.

import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import FontSize from "@tiptap/extension-font-size";
import { ResizableImage } from "@/components/ResizableImageExtension";
import Link from "@tiptap/extension-link";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Youtube from "@tiptap/extension-youtube";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { RichTextToolbar } from "@/components/editor/RichTextToolbar";

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write your announcement…",
  compact = false,
  scrollable = false,
  editorRef,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  compact?: boolean;
  /**
   * Keep the toolbar in view by scrolling the article inside the editor box
   * instead of letting the whole editor grow down the page.
   */
  scrollable?: boolean;
  editorRef?: React.MutableRefObject<Editor | null>;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      FontSize,
      TextStyle,
      Color,
      Youtube.configure({
        controls: true,
        nocookie: true,
        allowFullscreen: true,
        width: 640,
        height: 360,
      }),
      ResizableImage.configure({ inline: false, allowBase64: false }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: "noopener noreferrer" },
      }),
    ],
    content: value || "",
    // Re-render on every transaction so the toolbar's active states follow the
    // cursor — including a selected image, whose alignment buttons only make
    // sense while it is selected.
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        // Links are styled explicitly: the `prose` classes are inert here (the
        // typography plugin isn't registered), so without these a linked word
        // looks identical to plain text while editing.
        class: `prose prose-sm max-w-none text-foreground ${
          compact ? "min-h-[100px]" : "min-h-[220px]"
        } focus:outline-none px-4 py-3 [&_p]:my-3 [&_p:empty]:min-h-[1.25em] [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_img]:max-w-full [&_img]:rounded-lg [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-semibold [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:max-w-full [&_iframe]:rounded-lg [&_a]:cursor-pointer [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2`,
        tabindex: "0",
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  // Sync external value changes (e.g. clearing the editor after sending)
  // into the editor without clobbering the cursor while typing.
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (value !== current) {
      editor.commands.setContent(value || "");
    }
  }, [value, editor]);

  // Expose the editor instance to the parent so it can focus programmatically.
  useEffect(() => {
    if (editorRef) editorRef.current = editor;
  }, [editor, editorRef]);

  if (!editor) {
    return (
      <div className="flex h-40 items-center justify-center rounded-md border border-border bg-card">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <RichTextToolbar editor={editor} />

      {/* Editor surface — scrolls inside the box when `scrollable` is set so
          the toolbar stays in view while writing a long article. */}
      <div
        className={
          scrollable
            ? "max-h-[60vh] overflow-y-auto overscroll-contain"
            : undefined
        }
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

// Render read-only rich HTML (for the announcement modal / auto-popup).
// Sanitization note: content is authored by verified admins only and
// stored in the database; we render it via dangerouslySetInnerHTML.
export function RichTextContent({ html }: { html: string }) {
  return (
    <div
      className="prose prose-sm max-w-none [&_p]:my-3 [&_p:empty]:min-h-[1.25em] [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_img]:max-w-full [&_img]:rounded-lg [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ol]:list-decimal [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:max-w-full [&_iframe]:rounded-lg [&_div[data-youtube-video]]:my-4"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
