import type { ReactNode } from "react";

/** A fact in a small box, such as an interest or a role. For something to tap, `FilterChip`. */
export default function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex min-h-9 items-center gap-1.5 rounded-control bg-night-600 px-3.5 py-1 text-sm font-semibold text-haze-100">
      {children}
    </span>
  );
}
