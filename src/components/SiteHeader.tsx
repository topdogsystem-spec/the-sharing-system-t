import { Link } from "@tanstack/react-router";
import { Share2, LogOut, User, Shield, BarChart3 } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useIsPremium } from "@/hooks/useIsPremium";
import { AnnouncementBell } from "@/components/AnnouncementBell";

// Shared top navigation bar. Fixed at the top of the viewport. Shows the
// brand, an admin link (admins only), a My Profile link, and a sign-out
// button — matching the header used on the home page.
export function SiteHeader() {
  const { isAdmin } = useIsAdmin();
  const { isPremium } = useIsPremium();
  // Stats link is visible to premium members and admins only.
  const canViewStats = isAdmin || isPremium;

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <nav className="fixed top-0 w-full border-b bg-white z-50">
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
            <Link
              to="/admin"
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
            >
              <Shield className="h-4 w-4" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}
          <AnnouncementBell />
          {canViewStats && (
            <Link
              to="/my-stats"
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
            >
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Stats</span>
            </Link>
          )}
          <Link
            to="/profile"
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
          >
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">My Profile</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
