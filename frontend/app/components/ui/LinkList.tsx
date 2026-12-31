import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import CountBadge from "@/app/components/ui/CountBadge";

export const linkRowClasses =
  "flex min-h-[58px] w-full cursor-pointer items-center gap-3.5 px-4 text-left text-[17px] font-semibold hover:bg-night-700";
export const linkIconClasses = "h-[22px] w-[22px] flex-none text-haze-200";

/** A panel of places to go, one row each. How a phone shows a menu of pages. */
export default function LinkList({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-night-500 overflow-hidden rounded-2xl bg-night-800">
      {children}
    </div>
  );
}

export function LinkRow({
  label,
  href,
  icon: Icon,
  count,
}: {
  label: string;
  href: string;
  icon: LucideIcon;
  /** How many things wait there. */
  count?: number;
}) {
  return (
    <Link href={href} className={linkRowClasses}>
      <Icon className={linkIconClasses} aria-hidden="true" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <CountBadge count={count} />}
      <ChevronRight className="h-5 w-5 flex-none text-haze-200" aria-hidden="true" />
    </Link>
  );
}
