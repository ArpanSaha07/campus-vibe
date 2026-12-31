import { CalendarDays, History, Instagram, LayoutDashboard, Pencil, UsersRound } from "lucide-react";
import type { SideNavSection } from "@/app/components/ui/SideNav";

/**
 * The club dashboard's sections, in the desktop menu and in the list under the
 * phone's overview. Owners and admins see the same ones: the roles differ only
 * in what Team lets them do.
 */
export const CLUB_SECTIONS: readonly SideNavSection[] = [
  { segment: "", label: "Overview", icon: LayoutDashboard },
  { segment: "club", label: "Club page", icon: Pencil },
  { segment: "events", label: "Events", icon: CalendarDays },
  { segment: "instagram", label: "Instagram", icon: Instagram },
  { segment: "admins", label: "Team", icon: UsersRound },
  { segment: "activity", label: "Activity", icon: History },
];
