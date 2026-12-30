import { useState, useRef } from "react";
import { Link } from "@tanstack/react-router";
import {
  Share2,
  User,
  Shield,
  BarChart3,
  UsersRound,
  LifeBuoy,
  Megaphone,
  ChevronDown,
  GraduationCap,
  LayoutGrid,
  FileText,
  Library,
  Video,
  Crown,
} from "lucide-react";

import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AnnouncementBell } from "@/components/AnnouncementBell";
import { useAdminCounts } from "@/hooks/useAdminCounts";
import { useImpersonation } from "@/hooks/useImpersonation";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";

// Shared top navigation bar. Fixed at the top of the viewport. Shows the
// brand, a Sharing Hub dropdown (all members), an admin link (admins only),
// a Messages link, and the announcement bell.
export function SiteHeader() {
  const { isAdmin, isSuperAdmin } = useIsAdmin();
  const {
    total: adminTotal,
    newTickets: adminNewTickets,
    chatCount: adminChatCount,
    memberReplies: adminMemberReplies,
    pendingVideos: adminPendingVideos,
    adminComments: adminVideoComments,
  } = useAdminCounts(isAdmin);
  const { active: impersonating } = useImpersonation();

  // Hover-activated dropdown for the Sharing Hub menu on desktop. A short
  // grace-period timer keeps the menu open while the cursor travels from
  // the trigger to the (portaled) content; tap still toggles on mobile.
  const [hubMenuOpen, setHubMenuOpen] = useState(false);
  const hubMenuTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const openHubMenu = () => {
    clearTimeout(hubMenuTimer.current);
    setHubMenuOpen(true);
  };
  const closeHubMenu = () => {
    hubMenuTimer.current = setTimeout(() => setHubMenuOpen(false), 150);
  };

  // Hover-activated dropdown for the Admin menu on desktop. A short
  // grace-period timer keeps the menu open while the cursor travels from
  // the trigger to the (portaled) content; tap still toggles on mobile.
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const adminMenuTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const openAdminMenu = () => {
    clearTimeout(adminMenuTimer.current);
    setAdminMenuOpen(true);
  };
  const closeAdminMenu = () => {
    adminMenuTimer.current = setTimeout(() => setAdminMenuOpen(false), 150);
  };

  return (
    <nav
      className={`fixed top-0 w-full border-b bg-white z-50 ${impersonating ? "top-10" : ""}`}
    >
      <div className="container mx-auto px-4 h-16 flex items-center justify-between relative">
        <Link
          to="/"
          className="flex items-center gap-2 z-10"
          aria-label="The Sharing System home"
        >
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Share2 className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="hidden sm:flex flex-col leading-tight">
            <span className="font-heading font-bold text-xl tracking-tight">
              The Sharing System
            </span>
            <span className="text-[10px] font-medium text-muted-foreground">
              A Healthy Endeavors company
            </span>
          </div>
        </Link>
        <div className="flex items-center gap-2 z-10">
          {isAdmin && (
            <DropdownMenu open={adminMenuOpen} onOpenChange={setAdminMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  onMouseEnter={openAdminMenu}
                  onMouseLeave={closeAdminMenu}
                  className="relative flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Shield className="h-4 w-4" />
                  <span className="hidden sm:inline">Admin</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  {adminTotal > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground ring-2 ring-white">
                      {adminTotal > 9 ? "9+" : adminTotal}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-52"
                onMouseEnter={openAdminMenu}
                onMouseLeave={closeAdminMenu}
              >
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Admin sections
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {/* Owner-only workspace — hidden from every other admin. */}
                {isSuperAdmin && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link
                        to="/super-admin"
                        className="flex items-center gap-2 font-semibold text-primary"
                      >
                        <Crown className="h-4 w-4" />
                        Super Admin
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem asChild>
                  <Link
                    to="/admin"
                    search={{ tab: "stats" }}
                    className="flex items-center gap-2"
                  >
                    <BarChart3 className="h-4 w-4" />
                    Stats
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    to="/admin"
                    search={{ tab: "members" }}
                    className="flex items-center gap-2"
                  >
                    <UsersRound className="h-4 w-4" />
                    Members
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    to="/admin"
                    search={{ tab: "support" }}
                    className="flex items-center gap-2"
                  >
                    <LifeBuoy className="h-4 w-4" />
                    Support
                    {(adminNewTickets > 0 ||
                      adminMemberReplies > 0 ||
                      adminChatCount > 0) && (
                      <span className="ml-auto flex items-center gap-1">
                        {adminNewTickets > 0 && (
                          <span
                            className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground"
                            title={`${adminNewTickets} new ticket${adminNewTickets === 1 ? "" : "s"} awaiting a reply`}
                          >
                            {adminNewTickets}
                          </span>
                        )}
                        {/* A member answered an existing ticket — clears once
                            that ticket's conversation has been opened. */}
                        {adminMemberReplies > 0 && (
                          <span
                            className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground"
                            title={`${adminMemberReplies} new member repl${adminMemberReplies === 1 ? "y" : "ies"} to read`}
                          >
                            {adminMemberReplies}
                          </span>
                        )}
                        {adminChatCount > 0 && (
                          <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary">
                            {adminChatCount}
                          </span>
                        )}
                      </span>
                    )}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    to="/admin"
                    search={{ tab: "announcements" }}
                    className="flex items-center gap-2"
                  >
                    <Megaphone className="h-4 w-4" />
                    Announcements
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    to="/admin"
                    search={{ tab: "videos" }}
                    className="flex items-center gap-2"
                  >
                    <Video className="h-4 w-4" />
                    Videos
                    {adminPendingVideos > 0 && (
                      <span className="ml-auto rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground">
                        {adminPendingVideos}
                      </span>
                    )}
                    {/* New Admin Comments from other admins — clears once the
                        Videos tab has been opened. */}
                    {adminVideoComments > 0 && (
                      <span
                        className={`${adminPendingVideos > 0 ? "" : "ml-auto"} rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary`}
                        title={`${adminVideoComments} new admin comment${adminVideoComments === 1 ? "" : "s"} from other admins`}
                      >
                        {adminVideoComments}
                      </span>
                    )}
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Link
            to="/"
            className="relative flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
          >
            <Library className="h-4 w-4" />
            <span className="hidden sm:inline">Library</span>
          </Link>
          <AnnouncementBell />
          {/* Sharing Hub — visible to all signed-in members. */}
          <DropdownMenu open={hubMenuOpen} onOpenChange={setHubMenuOpen}>
            <DropdownMenuTrigger asChild>
              <button
                onMouseEnter={openHubMenu}
                onMouseLeave={closeHubMenu}
                className="relative flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
              >
                <LayoutGrid className="h-4 w-4" />
                <span className="hidden sm:inline">Sharing Hub</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-52"
              onMouseEnter={openHubMenu}
              onMouseLeave={closeHubMenu}
            >
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Sharing Hub
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  My Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/my-stats" className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />
                  Stats
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/training" className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4" />
                  Training
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/documents" className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Documents
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/submit-video" className="flex items-center gap-2">
                  <Video className="h-4 w-4" />
                  Submit a Video
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </nav>
  );
}
