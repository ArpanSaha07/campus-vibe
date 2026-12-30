"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export interface SideNavSection {
  /** Added to `base`. Empty for the first section, which lives at `base` itself. */
  segment: string;
  label: string;
  icon: LucideIcon;
}

export const sideNavItemClasses =
  "flex min-h-11 items-center gap-2.5 rounded-control px-4 text-base font-semibold whitespace-nowrap transition-colors";

/**
 * The sections of a dashboard or of the settings: a column from lg up, a row
 * that scrolls sideways on a phone. Not a menu button, because hiding five
 * destinations costs a tap and buys nothing.
 */
export default function SideNav({
  label,
  base,
  sections,
  children,
}: {
  label: string;
  base: string;
  sections: readonly SideNavSection[];
  /** Extra `<li>`s after the sections. */
  children?: ReactNode;
}) {
  const pathname = usePathname();
  const row = useRef<HTMLUListElement>(null);

  // On a phone the current section can sit past the edge of the row.
  useEffect(() => {
    const current = row.current?.querySelector<HTMLElement>("[aria-current]");
    if (!row.current || !current) return;
    row.current.scrollLeft =
      current.offsetLeft - (row.current.clientWidth - current.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav aria-label={label} className="-mx-4 lg:mx-0 lg:w-60 lg:flex-none">
      <ul
        ref={row}
        className="scrollbar-none relative flex gap-2 overflow-x-auto px-4 py-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0"
      >
        {sections.map(({ segment, label: name, icon: Icon }) => {
          const href = segment ? `${base}/${segment}` : base;
          // The first section's address is the start of every other one, so it
          // is only current on an exact match.
          const active = segment ? pathname.startsWith(href) : pathname === base;
          return (
            <li key={name}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`${sideNavItemClasses} ${
                  active
                    ? "bg-neon-yellow text-night-900 lg:bg-night-600 lg:text-white"
                    : "bg-night-700 text-white hover:bg-night-600 lg:bg-transparent lg:hover:bg-night-700"
                }`}
              >
                <Icon
                  className={`h-5 w-5 flex-none ${active ? "lg:text-neon-yellow" : ""}`}
                  aria-hidden="true"
                />
                {name}
              </Link>
            </li>
          );
        })}
        {children}
      </ul>
    </nav>
  );
}
