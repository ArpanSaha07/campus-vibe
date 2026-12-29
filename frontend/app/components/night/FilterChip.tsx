import type { ReactNode } from "react";

/** One choice in a row of filters. The chosen one is yellow. */
export default function FilterChip({
  selected = false,
  onClick,
  children,
}: {
  selected?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`h-11 flex-none cursor-pointer rounded-[10px] px-5 text-[15px] font-semibold whitespace-nowrap transition-colors ${
        selected ? "bg-neon-yellow text-night-900" : "bg-night-700 text-white hover:bg-night-600"
      }`}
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
