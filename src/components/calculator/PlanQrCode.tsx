// QR code for the calculator "restore code".
//
// The printed feeding plan carries the 8-character code as text; this renders
// the same code as a scannable QR that opens the calculator with the plan
// already restored, so a phone can jump straight back into it.

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { cn } from "@/lib/utils";
import { normalizePlanCode } from "@/lib/calculator-plan-schema";

/** The calculator route that accepts `?plan=<code>`. */
export const PLAN_RESTORE_PATH = "/calculator";

/** Absolute URL a phone lands on when it scans the printed code. */
export function planRestoreUrl(code: string): string {
  const normalized = normalizePlanCode(code);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}${PLAN_RESTORE_PATH}?plan=${normalized}`;
}

export type PlanQrCodeProps = {
  code: string;
  /** Rendered size in pixels. */
  size?: number;
  className?: string;
};

export function PlanQrCode({ code, size = 104, className }: PlanQrCodeProps) {
  // The origin is only known in the browser, so build the URL after mount. The
  // wrapper keeps its final size either way, so nothing shifts when it lands.
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    setUrl(planRestoreUrl(code));
  }, [code]);

  return (
    <div
      className={cn("shrink-0 bg-white p-1 leading-none", className)}
      style={{ width: size + 8, height: size + 8 }}
      role="img"
      aria-label={`QR code to open plan ${normalizePlanCode(code)}`}
    >
      {url && (
        <QRCodeSVG
          value={url}
          size={size}
          level="M"
          bgColor="#ffffff"
          fgColor="#000000"
          title={`Scan to open plan ${normalizePlanCode(code)}`}
        />
      )}
    </div>
  );
}
