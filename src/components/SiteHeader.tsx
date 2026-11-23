import { useState, useRef } from "react";
import { Link } from "@tanstack/react-router";
import {
  Share2,
  User,
  Shield,
  BarChart3,
  Eye,
  Mail,
  UsersRound,
  LifeBuoy,
  Megaphone,
  ChevronDown,
  GraduationCap,
  LayoutGrid,
  FileText,
} from "lucide-react";

import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useViewAsMember } from "@/hooks/useViewAsMember";
import { AnnouncementBell } from "@/components/AnnouncementBell";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { useAdminCounts } from "@/hooks/useAdminCounts";
import { useImpersonation } from "@/hooks/useImpersonation";
import { Switch } from "@/components/ui/switch";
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
  const { isAdmin, isRealSuperAdmin } = useIsAdmin();
  const { viewAsMember, setViewAsMember } = useViewAsMember();
  const unreadMessages = useUnreadMessages();
  const {
    total: adminTotal,
    newTickets: adminNewTickets,
    chatCount: adminChatCount,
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
          <span className="font-heading font-bold text-xl tracking-tight">
            The Sharing System
          </span>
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
                    {adminNewTickets > 0 && (
                      <span className="ml-auto rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground">
                        {adminNewTickets}
                      </span>
                    )}
                    {adminChatCount > 0 && (
                      <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary">
                        {adminChatCount}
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
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {/* Super-admin-only "view as member" toggle. Lets the owner
              preview the exact experience a non-paying member sees (locked
              Sharing Plus Link, no Admin link, upgrade checkout on stats).
              The toggle itself keys off the real super_admin check so it
              stays visible when the effective admin role is masked. */}
          {isRealSuperAdmin && (
            <label
              className="flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-medium text-primary cursor-pointer select-none"
              title={
                viewAsMember
                  ? "You are viewing the site as a regular member. Click to return to admin view."
                  : "View the site as a regular (non-paying) member to test the gated features."
              }
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">View as member</span>
              <Switch
                checked={viewAsMember}
                onCheckedChange={setViewAsMember}
                className="scale-90"
                aria-label="Toggle view as member"
              />
            </label>
          )}
          <AnnouncementBell />
          <Link
            to="/messages"
            className="relative flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
          >
            <Mail className="h-4 w-4" />
            <span className="hidden sm:inline">Messages</span>
            {unreadMessages > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground ring-2 ring-white">
                {unreadMessages > 9 ? "9+" : unreadMessages}
              </span>
            )}
          </Link>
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
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </nav>
  );
}
