// The value shown in the contact manager's Devices tile: how many people opened
// a share on a phone, a tablet and a computer.
//
// Icons rather than words, because the tile is a sixth of the engagement row;
// the word is still there for a screen reader and for the hover tooltip. A
// contact with nothing recorded yet shows a dash — share views made before
// device tracking existed carry no device, so a row of zeroes would mislead.

import { HelpCircle, Monitor, Smartphone, Tablet } from "lucide-react";

import {
  DEVICE_KIND_LABELS,
  deviceBreakdown,
  type DeviceKind,
} from "@/lib/device-kind";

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
    <span
      className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold tabular-nums"
      aria-label={entries
        .map(({ kind, count }) => `${count} ${DEVICE_KIND_LABELS[kind]}`)
        .join(", ")}
    >
      {entries.map(({ kind, count }) => {
        const Icon = ICONS[kind];
        return (
          <span
            key={kind}
            className="inline-flex items-center gap-0.5"
            title={DEVICE_KIND_LABELS[kind]}
          >
            <Icon
              className="h-3.5 w-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            {count}
          </span>
        );
      })}
    </span>
  );
}
