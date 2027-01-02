import type { ReactNode } from "react";

/**
 * A short name above an icon-only control, on hover and on keyboard focus.
 *
 * Hidden from screen readers, so the control still needs its own aria-label.
 * A touch screen never shows it: Tailwind applies hover only where a device can.
 */
export default function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="group/tooltip relative inline-flex">
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 rounded-control bg-haze-100 px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap text-night-900 group-hover/tooltip:block group-has-focus-visible/tooltip:block"
      >
        {text}
      </span>
    </span>
  );
}
