"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";

export interface SideNavSection {
  /** Added to `base`. Empty for the first section, which lives at `base` itself. */
  segment: string;
  label: string;
  icon: LucideIcon;
}

/**
 * The sections of a dashboard or of the settings, beside them on desktop. A
 * phone has a page that lists them instead, and each brings its own title row.
 */
export default function SideNav({
  label,
  base,
  sections,
}: {
  label: string;
  base: string;
  sections: readonly SideNavSection[];
}) {
  const pathname = usePathname();

  return (
    <nav aria-label={label} className="hidden w-[232px] flex-none lg:block">
      <ul className="flex flex-col gap-1">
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
                className={`flex min-h-[50px] items-center gap-3 rounded-control px-4 text-[17px] font-semibold transition-colors ${
                  active ? "bg-night-600" : "hover:bg-night-700"
                }`}
              >
                <Icon
                  className={`h-[21px] w-[21px] flex-none ${active ? "text-neon-yellow" : "text-haze-200"}`}
                  aria-hidden="true"
                />
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
