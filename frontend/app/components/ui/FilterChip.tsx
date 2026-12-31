import type { ReactNode } from "react";

/** The look of one choice in a row, shared with tabs, which need another role. */
export function chipClasses(selected: boolean) {
  return `h-11 flex-none cursor-pointer rounded-control px-5 text-base font-semibold whitespace-nowrap transition-colors ${
    selected ? "bg-neon-yellow text-night-900" : "bg-night-700 text-white hover:bg-night-600"
  }`;
}

/** One choice in a row of filters. The chosen one is yellow. */
export default function FilterChip({
  selected = false,
  onClick,
  disabled,
  children,
}: {
  selected?: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      disabled={disabled}
      className={`${chipClasses(selected)} disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

/** Scrolls sideways on a phone, wraps from lg up. Bleeds to the screen edge. */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:flex-wrap lg:gap-2.5 lg:px-0"
    >
      {children}
    </div>
  );
}
