"use client";

import Link from "next/link";
import {
  CalendarDays,
  ExternalLink,
  History,
  Instagram,
  LayoutDashboard,
  Pencil,
  Users,
} from "lucide-react";
import SideNav, { sideNavItemClasses } from "@/app/components/ui/SideNav";

/**
 * The club dashboard's sections. Owners and admins see the same ones: the two
 * roles differ only in the actions offered inside Administrators, and hiding a
 * section would leave admins guessing at what exists.
 */
const SECTIONS = [
  { segment: "", label: "Overview", icon: LayoutDashboard },
  // Second, as §29 of the governance spec orders the sections. Open to owners
  // and admins alike: everyone who can reach this dashboard edits the club.
  { segment: "club", label: "Edit Club page", icon: Pencil },
  { segment: "events", label: "Edit Events", icon: CalendarDays },
  // Below Edit Events because what it does is fill that list for you.
  { segment: "instagram", label: "Instagram", icon: Instagram },
  { segment: "admins", label: "Administrators", icon: Users },
  // Last on purpose: it is a record of what already happened, so it is where
  // you go after noticing something, not where you start.
  { segment: "activity", label: "Activity", icon: History },
] as const;

export default function ManageSidebar({ clubId }: { clubId: string }) {
  return (
    <SideNav label="Club management" base={`/manage/${clubId}`} sections={SECTIONS}>
      <li className="lg:mt-3 lg:border-t lg:border-night-500 lg:pt-3">
        <Link
          href={`/clubs/${clubId}`}
          className={`${sideNavItemClasses} text-haze-200 hover:bg-night-700 hover:text-white`}
        >
          <ExternalLink className="h-5 w-5 flex-none" aria-hidden="true" />
          View public page
        </Link>
      </li>
    </SideNav>
  );
}
