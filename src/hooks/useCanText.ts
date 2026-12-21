import { useEffect, useState } from "react";
import { detectTextCapability } from "@/lib/device-capabilities";

// Whether this device can open an `sms:` link (i.e. has a messaging app to
// hand it to). Used to drop the "Text" option from the share dialog on
// desktops that would silently do nothing when it is clicked.
//
// Starts as `true` so server rendering and the first client render agree, then
// settles in an effect. The share dialog only mounts its contents once it is
// opened by a click, which is always after that effect has run — so the button
// never flickers in or out.
export function useCanText(): boolean {
  const [canText, setCanText] = useState(true);

  useEffect(() => {
    const nav = navigator as Navigator & {
      userAgentData?: { mobile?: boolean };
    };
    const { canText: capable } = detectTextCapability({
      userAgent: nav.userAgent ?? "",
      maxTouchPoints: nav.maxTouchPoints ?? 0,
      mobileHint: nav.userAgentData?.mobile,
    });
    setCanText(capable);
  }, []);

  return canText;
}
