import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { Link, useLocation } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

type NavLinkCompatProps = Omit<
  ComponentPropsWithoutRef<"a">,
  "className" | "href"
> & {
  className?: string;
  activeClassName?: string;
  pendingClassName?: string;
  to: string;
};

const NavLink = forwardRef<HTMLAnchorElement, NavLinkCompatProps>(
  (
    {
      className,
      activeClassName,
      pendingClassName: _pendingClassName,
      to,
      ...props
    },
    ref,
  ) => {
    const location = useLocation();
    const isActive =
      location.pathname === to ||
      (to !== "/" && location.pathname.startsWith(`${to}/`));

    return (
      <Link
        ref={ref as never}
        to={to as never}
        className={cn(className, isActive && activeClassName)}
        {...((props ?? {}) as Record<string, unknown>)}
      />
    );
  },
);

NavLink.displayName = "NavLink";

export { NavLink };
