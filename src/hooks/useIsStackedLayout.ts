import * as React from "react";

// Matches the contact manager's grid breakpoint: below `lg` the list and the
// detail panel collapse into one column, so the detail expands inline instead.
const STACKED_BREAKPOINT = 1024;

export function useIsStackedLayout() {
  const [stacked, setStacked] = React.useState(false);

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${STACKED_BREAKPOINT - 1}px)`);
    const onChange = () => setStacked(mql.matches);
    mql.addEventListener("change", onChange);
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return stacked;
}
