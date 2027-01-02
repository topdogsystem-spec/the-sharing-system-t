// Formatting toolbar for the rich-text editor: headings, bold/italic, colour,
// lists, alignment, font size, links, images, video embeds, emoji, file
// attachments and undo/redo. Kept in its own module so the editor component
// stays small.

import type { Editor } from "@tiptap/react";
import { useCallback, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Paperclip,
  Redo2,
  Undo2,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ColorPicker } from "./ColorPicker";
import { EmojiPicker } from "./EmojiPicker";
import { FONT_SIZES } from "./editor-constants";
import { ToolbarButton } from "./ToolbarButton";

type Alignment = "left" | "center" | "right";

export function RichTextToolbar({ editor }: { editor: Editor }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const setLink = useCallback(() => {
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

  // An image is a block node, so `text-align` on the surrounding paragraph
  // cannot move it — when an image is selected the align buttons set the
  // alignment on the image itself.
  const setAlignment = useCallback(
    (alignment: Alignment) => {
      if (editor.isActive("image")) {
        editor
          .chain()
          .focus()
          .updateAttributes("image", { textAlign: alignment })
          .run();
        return;
      }
      editor.chain().focus().setTextAlign(alignment).run();
    },
    [editor],
  );

  const alignmentActive = useCallback(
    (alignment: Alignment) => {
      if (editor.isActive("image")) {
        return editor.getAttributes("image").textAlign === alignment;
      }
      return editor.isActive({ textAlign: alignment });
    },
    [editor],
  );

  const handleUpload = useCallback(
    async (file: File) => {
      if (!supabase) return;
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
    const url = window.prompt("Paste the image URL:");
    if (!url) return;
    editor.chain().focus().setImage({ src: url }).run();
  }, [editor]);

  const handleAddVideo = useCallback(() => {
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

  const handleAttach = useCallback(
    async (file: File) => {
      if (!supabase) return;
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

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-border bg-secondary/30 p-2 text-foreground">
      <ToolbarButton
        title="Heading 1"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        active={editor.isActive("heading", { level: 1 })}
      >
        <Heading1 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        title="Heading 2"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        active={editor.isActive("heading", { level: 2 })}
      >
        <Heading2 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        title="Heading 3"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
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

      <ColorPicker editor={editor} />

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
        onClick={() => setAlignment("left")}
        active={alignmentActive("left")}
      >
        <AlignLeft className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        title="Align center"
        onClick={() => setAlignment("center")}
        active={alignmentActive("center")}
      >
        <AlignCenter className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        title="Align right"
        onClick={() => setAlignment("right")}
        active={alignmentActive("right")}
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

      <EmojiPicker editor={editor} />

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
