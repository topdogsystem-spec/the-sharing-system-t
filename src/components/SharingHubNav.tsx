import { Link, useLocation } from "@tanstack/react-router";
import { User, BarChart3, GraduationCap, FileText, Video } from "lucide-react";
import { useUnseenVideoNotes } from "@/hooks/useUnseenVideoNotes";

// Horizontal navigation bar shown on every Sharing Hub page, mirroring the
// admin dashboard's tabbed layout. Sits sticky just below the fixed site
// header so members can jump between hub sections without going back to the
// header dropdown.
const hubLinks = [
  { to: "/profile", label: "My Profile", icon: User },
  { to: "/my-stats", label: "Stats", icon: BarChart3 },
  { to: "/training", label: "Training", icon: GraduationCap },
  { to: "/documents", label: "Documents", icon: FileText },
  { to: "/submit-video", label: "Submit a Video", icon: Video },
] as const;

export function SharingHubNav() {
  const { pathname } = useLocation();
  const unseenNotes = useUnseenVideoNotes();

  return (
    <div className="sticky top-16 z-30 mt-16 border-b border-border bg-background/95 backdrop-blur">
      <div className="container mx-auto max-w-6xl px-4">
        <nav className="flex h-12 items-center justify-center gap-1 overflow-x-auto">
          {hubLinks.map((link) => {
            const active = pathname === link.to;
            const Icon = link.icon;
            const showBadge = link.to === "/submit-video" && unseenNotes > 0;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{link.label}</span>
                {showBadge && (
                  <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold leading-none text-primary-foreground">
                    {unseenNotes > 99 ? "99+" : unseenNotes}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
