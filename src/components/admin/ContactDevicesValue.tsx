// The value shown in the contact manager's Devices tile: how many people opened
// a share on a phone, a tablet and a computer.
//
// Icons rather than words, because the tile is a sixth of the engagement row;
// the word is still there for a screen reader. Each number is a button that
// opens a small tooltip naming the device, for a member who does not recognise
// the icon. A contact with nothing recorded yet shows a dash — share views made
// before device tracking existed carry no device, so a row of zeroes would
// mislead.

import { useState } from "react";
import { HelpCircle, Info, Monitor, Smartphone, Tablet } from "lucide-react";

import {
  DEVICE_KIND_LABELS,
  DEVICE_KIND_SINGULAR,
  deviceBreakdown,
  deviceViewerSentence,
  type DeviceKind,
} from "@/lib/device-kind";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const ICONS: Record<DeviceKind, typeof Smartphone> = {
  mobile: Smartphone,
  tablet: Tablet,
  desktop: Monitor,
  unknown: HelpCircle,
};

export function ContactDevicesValue({
  devices,
}: {
  devices?: Partial<Record<DeviceKind, number>> | null;
}) {
  const entries = deviceBreakdown(devices);
  // Only one tooltip is open at a time, so tapping a second number closes the
  // first instead of stacking little cards over the panel.
  const [openKind, setOpenKind] = useState<DeviceKind | null>(null);

  if (entries.length === 0) {
    return (
      <span
        className="text-sm font-semibold text-muted-foreground"
        title="No share view recorded on a device yet"
      >
        —
      </span>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-bold tabular-nums">
      {entries.map(({ kind, count }) => {
        const Icon = ICONS[kind];
        const label = DEVICE_KIND_LABELS[kind];
        const spoken =
          count === 1 ? DEVICE_KIND_SINGULAR[kind] : label.toLowerCase();
        return (
          <Popover
            key={kind}
            open={openKind === kind}
            onOpenChange={(open) => setOpenKind(open ? kind : null)}
          >
            <PopoverTrigger asChild>
              <button
                type="button"
                className="-mx-0.5 inline-flex items-center gap-0.5 rounded px-0.5 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`${count} ${spoken} — show the device name`}
              >
                <Icon
                  className="h-3.5 w-3.5 text-muted-foreground"
                  aria-hidden="true"
                />
                {count}
                <Info
                  className="h-3 w-3 text-muted-foreground/60"
                  aria-hidden="true"
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="center"
              className="w-auto max-w-[220px] p-2 text-xs"
            >
              <p className="font-semibold">{label}</p>
              <p className="mt-0.5 text-muted-foreground">
                {deviceViewerSentence(kind, count)}
              </p>
            </PopoverContent>
          </Popover>
        );
      })}
    </span>
  );
}
