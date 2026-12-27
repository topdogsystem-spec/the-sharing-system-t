// One small chip that says a saved contact is also a Sharing System member —
// and, when they are, that the member has Share Plus.
//
// It sits beside the contact's name on the contact card and in the details
// card. Nothing renders for a contact that matches no member account, which is
// the common case.
//
// A Share Plus member is always a member, so the Share Plus chip carries the
// whole story on its own: the plain MEMBER chip is only shown to members who do
// not have Share Plus.
//
// Colors stay on design tokens (see src/styles.css): a teal outline chip for a
// member, the solid teal version for Share Plus, so neither reads as a
// temperature tier, a client green, a rep violet or a due-order amber.

import { Sparkles, UserCheck } from "lucide-react";

import type { ContactMembership } from "@/lib/contact-membership";
import { cn } from "@/lib/utils";

const CHIP =
  "inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide";

export function ContactMembershipBadges({
  membership,
  className,
}: {
  membership?: ContactMembership | null;
  className?: string;
}) {
  if (!membership?.isMember) return null;

  return (
    <span className={cn("inline-flex shrink-0 items-center", className)}>
      {membership.isSharePlus ? (
        <span
          title="Sharing Plus member"
          className={cn(CHIP, "bg-member-plus text-member-plus-foreground")}
        >
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          Share Plus
        </span>
      ) : (
        <span
          title="Sharing System member"
          className={cn(
            CHIP,
            "border border-member-border bg-member text-member-foreground",
          )}
        >
          <UserCheck className="h-3 w-3" aria-hidden="true" />
          Member
        </span>
      )}
    </span>
  );
}
