// Global banner shown when a super admin is impersonating a member.
// Renders nothing when not impersonating. Offers a one-click "Switch back"
// that restores the stashed admin session and reloads.

import { useNavigate } from "@tanstack/react-router";
import { ShieldAlert, ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";

import { useImpersonation } from "@/hooks/useImpersonation";

export function ImpersonationBanner() {
  const { active, targetEmail, switchBack } = useImpersonation();
  const navigate = useNavigate();

  if (!active) return null;

  const handleSwitchBack = async () => {
    try {
      await switchBack();
      toast.success("Switched back to your admin account.");
      await navigate({ to: "/admin", search: { tab: "stats" } });
    } catch {
      toast.error("Could not switch back. Try signing out and back in.");
    }
  };

  return (
    <div className="sticky top-0 z-[60] w-full bg-amber-500 text-amber-950 shadow-md">
      <div className="container mx-auto flex h-10 items-center justify-between gap-3 px-4 text-sm font-medium">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            You are viewing as{" "}
            <strong className="font-bold">{targetEmail ?? "a member"}</strong>{" "}
            (impersonation mode).
          </span>
        </div>
        <button
          onClick={handleSwitchBack}
          className="flex items-center gap-1.5 rounded-full bg-amber-950/90 px-3 py-1 text-xs font-semibold text-amber-50 transition-opacity hover:opacity-90"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Switch back to my account
        </button>
      </div>
    </div>
  );
}
