// Rich-text WYSIWYG editor built on TipTap for composing announcements.
// Supports headings, bold, bullet/numbered lists, text alignment, font size,
// text color, image insertion, and video embedding (YouTube URLs & iframe embed codes).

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
import { useCallback, useRef, useState, useEffect } from "react";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Heading1,
  Heading2,
  Heading3,
  ImageIcon,
  Link2,
  Loader2,
  Undo2,
  Redo2,
  Palette,
  Video,
  Smile,
  Paperclip,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const FONT_SIZES = [
  { label: "Small", value: "12px" },
  { label: "Normal", value: "16px" },
  { label: "Medium", value: "20px" },
  { label: "Large", value: "26px" },
  { label: "X-Large", value: "32px" },
];

const PRESET_COLORS = [
  { label: "Default", value: "" },
  { label: "Primary Blue", value: "#0ea5e9" },
  { label: "Navy Blue", value: "#1e3a8a" },
  { label: "Emerald Green", value: "#10b981" },
  { label: "Dark Green", value: "#14532d" },
  { label: "Ruby Red", value: "#ef4444" },
  { label: "Dark Red", value: "#7f1d1d" },
  { label: "Amber Gold", value: "#f59e0b" },
  { label: "Purple", value: "#8b5cf6" },
  { label: "Dark Gray", value: "#4b5563" },
];

const EMOJIS = [
  "😀",
  "😄",
  "😁",
  "😊",
  "😍",
  "🤩",
  "😎",
  "🤔",
  "👍",
  "👎",
  "👏",
  "🙌",
  "🙏",
  "💪",
  "🤝",
  "🫶",
  "❤️",
  "🔥",
  "✨",
  "⭐",
  "💯",
  "🎉",
  "🎊",
  "📢",
  "✅",
  "❌",
  "⚠️",
  "💡",
  "📌",
  "📎",
  "🎬",
  "🎥",
  "▶️",
  "🚀",
  "🌟",
  "🌈",
  "🐾",
  "🐶",
  "🐱",
  "🦴",
];

function ToolbarButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      tabIndex={-1}
      className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write your announcement…",
  compact = false,
  editorRef,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  compact?: boolean;
  editorRef?: React.MutableRefObject<Editor | null>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);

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

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes("link").href || "";
    const url = window.prompt("Enter the URL to link to:", previousUrl);
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    // Nothing selected and not already inside a link: insert the address as
    // the link text, so the link is actually visible in the article.
    if (editor.state.selection.empty && !previousUrl) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: url,
          marks: [{ type: "link", attrs: { href: url } }],
        })
        .run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  const handleUpload = useCallback(
    async (file: File) => {
      if (!editor || !supabase) return;
      setUploading(true);
      try {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}.${ext}`;
        const { error } = await supabase.storage
          .from("announcements")
          .upload(path, file, { contentType: file.type });
        if (error) throw error;
        const { data: pub } = supabase.storage
          .from("announcements")
          .getPublicUrl(path);
        editor.chain().focus().setImage({ src: pub.publicUrl }).run();
        toast.success("Image uploaded.");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Upload failed.";
        toast.error(msg);
      } finally {
        setUploading(false);
      }
    },
    [editor],
  );

  const handleImageUrl = useCallback(() => {
    if (!editor) return;
    const url = window.prompt("Paste the image URL:");
    if (!url) return;
    editor.chain().focus().setImage({ src: url }).run();
  }, [editor]);

  const handleAddVideo = useCallback(() => {
    if (!editor) return;
    const input = window.prompt(
      "Paste YouTube video URL, Short link, or iframe embed code:",
    );
    if (!input) return;

    let videoUrl = input.trim();

    // If user pasted full <iframe ... src="..." ...> embed code, extract the src URL
    if (videoUrl.includes("<iframe")) {
      const match = videoUrl.match(/src=["']([^"']+)["']/i);
      if (match && match[1]) {
        videoUrl = match[1];
      }
    }

    // Try setting Youtube embed
    try {
      editor.commands.setYoutubeVideo({
        src: videoUrl,
        width: 640,
        height: 360,
      });
      toast.success("Video embedded.");
    } catch {
      toast.error("Could not parse YouTube video URL/embed.");
    }
  }, [editor]);

  const handleEmoji = useCallback(
    (emoji: string) => {
      if (!editor) return;
      editor.chain().focus().insertContent(emoji).run();
      setEmojiOpen(false);
    },
    [editor],
  );

  const handleAttach = useCallback(
    async (file: File) => {
      if (!editor || !supabase) return;
      setUploading(true);
      try {
        const ext = file.name.split(".").pop()?.toLowerCase() || "file";
        const path = `${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}.${ext}`;
        const { error } = await supabase.storage
          .from("announcements")
          .upload(path, file, {
            contentType: file.type || "application/octet-stream",
          });
        if (error) throw error;
        const { data: pub } = supabase.storage
          .from("announcements")
          .getPublicUrl(path);
        // Images render inline as a preview; everything else becomes a
        // download link showing the file name.
        const isImage = file.type.startsWith("image/");
        if (isImage) {
          editor.chain().focus().setImage({ src: pub.publicUrl }).run();
          toast.success("Image added.");
        } else {
          editor
            .chain()
            .focus()
            .insertContent(
              `<a href="${pub.publicUrl}" download>${file.name}</a>&nbsp;`,
            )
            .run();
          toast.success("Attachment added.");
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Upload failed.";
        toast.error(msg);
      } finally {
        setUploading(false);
      }
    },
    [editor],
  );

  if (!editor) {
    return (
      <div className="flex h-40 items-center justify-center rounded-md border border-border bg-card">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const currentColor = editor.getAttributes("textStyle").color || "";

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-border bg-secondary/30 p-2 text-foreground">
        <ToolbarButton
          title="Heading 1"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 1 }).run()
          }
          active={editor.isActive("heading", { level: 1 })}
        >
          <Heading1 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Heading 2"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          active={editor.isActive("heading", { level: 2 })}
        >
          <Heading2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Heading 3"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
          active={editor.isActive("heading", { level: 3 })}
        >
          <Heading3 className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-border" />

        <ToolbarButton
          title="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive("bold")}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive("italic")}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-border" />

        {/* Text Color Picker Popover */}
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
            <p className="mb-2 text-xs font-semibold text-foreground">
              Text color
            </p>
            <div className="grid grid-cols-5 gap-1.5 mb-3">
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
            <div className="flex items-center gap-2 pt-2 border-t border-border">
              <input
                type="color"
                value={currentColor || "#000000"}
                onChange={(e) =>
                  editor.chain().focus().setColor(e.target.value).run()
                }
                className="h-7 w-8 cursor-pointer rounded border border-border p-0 bg-transparent"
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

        <span className="mx-1 h-6 w-px bg-border" />

        <ToolbarButton
          title="Bullet list"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive("bulletList")}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Numbered list"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive("orderedList")}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-border" />

        <ToolbarButton
          title="Align left"
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          active={editor.isActive({ textAlign: "left" })}
        >
          <AlignLeft className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Align center"
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          active={editor.isActive({ textAlign: "center" })}
        >
          <AlignCenter className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Align right"
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
          active={editor.isActive({ textAlign: "right" })}
        >
          <AlignRight className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-border" />

        {/* Font size */}
        <Select
          value={
            FONT_SIZES.find(
              (s) => s.value === editor.getAttributes("fontSize").fontSize,
            )?.value ?? ""
          }
          onValueChange={(v) => editor.chain().focus().setFontSize(v).run()}
        >
          <SelectTrigger
            className="h-8 w-[110px] border-border bg-card text-xs"
            tabIndex={-1}
          >
            <SelectValue placeholder="Size" />
          </SelectTrigger>
          <SelectContent>
            {FONT_SIZES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <span className="mx-1 h-6 w-px bg-border" />

        <ToolbarButton title="Insert link" onClick={setLink}>
          <Link2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Insert image from URL" onClick={handleImageUrl}>
          <ImageIcon className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Upload image"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ImageIcon className="h-4 w-4" />
          )}
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-border" />

        <ToolbarButton
          title="Embed Video (YouTube URL or iframe embed code)"
          onClick={handleAddVideo}
        >
          <Video className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-border" />

        {/* Emoji picker */}
        <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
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
                  onClick={() => handleEmoji(e)}
                  className="flex h-7 w-7 items-center justify-center rounded text-base transition-transform hover:scale-110 hover:bg-muted"
                >
                  {e}
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <ToolbarButton
          title="Attach file"
          onClick={() => attachmentInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Paperclip className="h-4 w-4" />
          )}
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-border" />

        <ToolbarButton
          title="Undo"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
        >
          <Undo2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Redo"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
        >
          <Redo2 className="h-4 w-4" />
        </ToolbarButton>
      </div>

      {/* Editor surface */}
      <EditorContent editor={editor} />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleUpload(file);
          e.target.value = "";
        }}
      />

      <input
        ref={attachmentInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleAttach(file);
          e.target.value = "";
        }}
      />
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
