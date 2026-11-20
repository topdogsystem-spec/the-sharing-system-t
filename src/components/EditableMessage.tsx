// Shared bubble for a chat/reply message that supports inline editing.
// Renders the body; when `canEdit` is true, shows a small pencil button that
// swaps the bubble into a compact RichTextEditor + Save/Cancel controls.
// `allowHtml` gates HTML rendering (admins may post rich text; members
// post plain text). `color` overrides the bubble background when set.

import { useState } from "react";
import { Pencil, X, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MessageBody } from "@/components/MessageBody";
import { RichTextEditor } from "@/components/RichTextEditor";

const isHtmlEmpty = (html: string) =>
  html.replace(/<[^>]*>/g, "").trim().length === 0;

export function EditableMessage({
  body,
  allowHtml,
  color,
  canEdit,
  editedAt,
  onEdit,
  children,
  className,
}: {
  body: string;
  allowHtml: boolean;
  color?: string | null;
  canEdit: boolean;
  editedAt?: string | null;
  onEdit: (newBody: string) => Promise<void>;
  children?: React.ReactNode;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(body);
  const [saving, setSaving] = useState(false);

  const startEdit = () => {
    setDraft(body);
    setEditing(true);
  };

  const save = async () => {
    if (isHtmlEmpty(draft)) {
      toast.error("Message cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      await onEdit(draft.trim());
      setEditing(false);
    } catch {
      // caller handles toast
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    setEditing(false);
    setDraft(body);
  };

  const style = color
    ? { backgroundColor: color, color: "#ffffff" }
    : undefined;

  if (editing) {
    return (
      <div className={className} style={style}>
        <div className="rounded-lg">
          <RichTextEditor
            value={draft}
            onChange={setDraft}
            compact
            placeholder="Edit your message…"
          />
        </div>
        <div className="mt-1.5 flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={cancel}
            disabled={saving}
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-black/10"
            title="Cancel"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || isHtmlEmpty(draft)}
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-black/10 disabled:opacity-40"
            title="Save"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={className} style={style}>
      {children}
      <MessageBody body={body} allowHtml={allowHtml} />
      {editedAt && (
        <p className="mt-0.5 text-[10px] opacity-60">(edited)</p>
      )}
      {canEdit && (
        <button
          type="button"
          onClick={startEdit}
          className="mt-1 flex items-center gap-1 text-[10px] opacity-50 transition-opacity hover:opacity-100"
          title="Edit message"
        >
          <Pencil className="h-3 w-3" />
          Edit
        </button>
      )}
    </div>
  );
}
