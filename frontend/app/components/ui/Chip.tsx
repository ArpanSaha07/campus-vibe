import type { ReactNode } from "react";
import { LIT, type Hue } from "@/app/lib/hues";

/** A fact in a small box, such as an interest or a role. `hue` lights it. For something to tap, `FilterChip`. */
export default function Chip({ children, hue }: { children: ReactNode; hue?: Hue }) {
  return (
    <span
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-control px-3.5 py-1 text-sm font-semibold ${
        hue ? `text-night-900 ${LIT[hue]}` : "bg-night-600 text-haze-100"
      }`}
    >
      {children}
    </span>
  );
}
