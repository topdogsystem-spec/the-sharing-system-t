// Per-member removal controls for the admin Member activity table.
//
// Two actions, super-admin only (enforced server-side):
//   * Deactivate / reactivate — bans or unbans the login. Keeps all data and
//     share links, and can be undone.
//   * Delete permanently — removes the account and everything attached to it,
//     behind a confirmation dialog because it cannot be undone.
//
// Both actions also cancel any live Stripe subscription, so a removed member is
// never billed for a site they can no longer sign in to. The confirmation
// dialogs say so before anything happens.

import { useState } from "react";
import { Loader2, Trash2, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";

import {
  adminDeleteMember,
  adminSetMemberDeactivated,
} from "@/lib/member-admin.functions";
import { cn } from "@/lib/utils";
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
  hasActiveSubscription = false,
  onDeactivatedChange,
  onDeleted,
  showLabels = false,
}: {
  userId: string;
  name: string;
  isDeactivated: boolean;
  hasActiveSubscription?: boolean;
  onDeactivatedChange: (userId: string, deactivate: boolean) => void;
  onDeleted?: () => void | Promise<void>;
  // Render "Restore" / "Delete" text next to the icons — used in the
  // deactivated-members filter so both actions are unmistakable.
  showLabels?: boolean;
}) {
  const setDeactivatedFn = useServerFn(adminSetMemberDeactivated);
  const deleteMemberFn = useServerFn(adminDeleteMember);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deactivateConfirmOpen, setDeactivateConfirmOpen] = useState(false);

  const applyDeactivation = async (deactivate: boolean) => {
    setBusy(true);
    try {
      const res = await setDeactivatedFn({ data: { userId, deactivate } });
      onDeactivatedChange(userId, deactivate);
      if (deactivate) {
        toast.success(
          res.subscriptionCanceled
            ? "Member deactivated and their subscription was canceled."
            : "Member deactivated — they can no longer sign in.",
        );
        if (res.subscriptionWarning) {
          toast.warning(
            `Their subscription could not be canceled automatically (${res.subscriptionWarning}). Cancel it in Stripe.`,
          );
        }
      } else {
        toast.success("Member reactivated — they can sign in again.");
      }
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
      setDeactivateConfirmOpen(false);
    }
  };

  const handleToggle = async () => {
    const deactivate = !isDeactivated;
    // Always confirm before deactivating — it blocks sign-in, and for a paying
    // member it also cancels their subscription (which cannot be undone).
    if (deactivate) {
      setDeactivateConfirmOpen(true);
      return;
    }
    await applyDeactivation(false);
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      const res = await deleteMemberFn({ data: { userId } });
      toast.success(
        res.subscriptionCanceled
          ? "Member deleted permanently and their subscription was canceled."
          : "Member deleted permanently.",
      );
      if (res.subscriptionWarning) {
        toast.warning(
          `Their subscription could not be canceled automatically (${res.subscriptionWarning}). Cancel it in Stripe.`,
        );
      }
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
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50",
          showLabels ? "px-2.5 py-1 text-xs font-medium" : "p-1.5",
        )}
        title={
          isDeactivated
            ? "Restore this member's access"
            : "Deactivate this member (blocks sign-in, keeps their data)"
        }
        aria-label={
          isDeactivated ? "Restore this member's access" : "Deactivate member"
        }
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isDeactivated ? (
          <UserCheck className="h-4 w-4" />
        ) : (
          <UserX className="h-4 w-4" />
        )}
        {showLabels && (isDeactivated ? "Restore" : "Deactivate")}
      </button>
      <button
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-full border border-destructive/30 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50",
          showLabels ? "px-2.5 py-1 text-xs font-medium" : "p-1.5",
        )}
        title="Delete this member permanently"
        aria-label="Delete this member permanently"
      >
        <Trash2 className="h-4 w-4" />
        {showLabels && "Delete"}
      </button>

      {/* Deactivate confirmation — always shown, and it also warns when the
          member is paying because deactivating cancels their billing. */}
      <AlertDialog
        open={deactivateConfirmOpen}
        onOpenChange={setDeactivateConfirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {hasActiveSubscription ? (
                <>
                  This member has an active subscription. Deactivating also
                  cancels that subscription in Stripe, which stops their billing
                  and cannot be undone — if they come back they will need to
                  subscribe again. Their data and share links are kept, and you
                  can reactivate their login later.
                </>
              ) : (
                <>
                  Deactivating blocks this member from signing in. Their data
                  and share links are kept, and you can reactivate them at any
                  time.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void applyDeactivation(true);
              }}
            >
              {hasActiveSubscription
                ? "Deactivate and cancel subscription"
                : "Deactivate member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {name} permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes their login and every record attached to it —
              profile, roles, favorites, reviews, video submissions, release
              forms and share links. Their old share links will stop working.
              Any active subscription is canceled in Stripe so they are not
              billed again. This cannot be undone. To simply block their sign-in
              instead, cancel and use the deactivate button.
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
