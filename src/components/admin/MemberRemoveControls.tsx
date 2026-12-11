// Per-member removal controls for the admin Member activity table.
//
// Two actions, super-admin only (enforced server-side):
//   * Deactivate / reactivate — bans or unbans the login. Reversible, keeps
//     all data and share links.
//   * Delete permanently — removes the account and everything attached to it,
//     behind a confirmation dialog because it cannot be undone.

import { useState } from "react";
import { Loader2, Trash2, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";

import {
  adminDeleteMember,
  adminSetMemberDeactivated,
} from "@/lib/member-admin.functions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function MemberRemoveControls({
  userId,
  name,
  isDeactivated,
  onDeactivatedChange,
  onDeleted,
}: {
  userId: string;
  name: string;
  isDeactivated: boolean;
  onDeactivatedChange: (userId: string, deactivate: boolean) => void;
  onDeleted?: () => void | Promise<void>;
}) {
  const setDeactivatedFn = useServerFn(adminSetMemberDeactivated);
  const deleteMemberFn = useServerFn(adminDeleteMember);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleToggle = async () => {
    const deactivate = !isDeactivated;
    setBusy(true);
    try {
      await setDeactivatedFn({ data: { userId, deactivate } });
      onDeactivatedChange(userId, deactivate);
      toast.success(
        deactivate
          ? "Member deactivated — they can no longer sign in."
          : "Member reactivated — they can sign in again.",
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not update this member.";
      toast.error(
        message.includes("Forbidden")
          ? "Only super admins can remove members."
          : message,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteMemberFn({ data: { userId } });
      toast.success("Member deleted permanently.");
      setConfirmOpen(false);
      await onDeleted?.();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not delete this member.";
      toast.error(
        message.includes("Forbidden")
          ? "Only super admins can remove members."
          : message,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={handleToggle}
        disabled={busy}
        className="inline-flex items-center justify-center rounded-full border border-border p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
        title={
          isDeactivated
            ? "Reactivate this member"
            : "Deactivate this member (blocks sign-in, keeps their data)"
        }
        aria-label={
          isDeactivated ? "Reactivate this member" : "Deactivate this member"
        }
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isDeactivated ? (
          <UserCheck className="h-4 w-4" />
        ) : (
          <UserX className="h-4 w-4" />
        )}
      </button>
      <button
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
        className="inline-flex items-center justify-center rounded-full border border-destructive/30 p-1.5 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
        title="Delete this member permanently"
        aria-label="Delete this member permanently"
      >
        <Trash2 className="h-4 w-4" />
      </button>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {name} permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes their login and every record attached to it —
              profile, roles, favorites, reviews, video submissions, release
              forms and share links. Their old share links will stop working.
              This cannot be undone. To simply block their sign-in instead,
              cancel and use the deactivate button.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDelete();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
