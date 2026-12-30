import { GraduationCap, KeyRound, Mail, Sparkles, User } from "lucide-react";
import type { SideNavSection } from "@/app/components/ui/SideNav";

export const SETTINGS_BASE = "/profile/edit";

/**
 * The settings, as five pages rather than one long one: each saves on its own,
 * and one Save at the foot of everything would mean different things depending
 * on how far you had scrolled. Account is last, because it is visited least and
 * is the only one with something that cannot be undone.
 */
export const SETTINGS_SECTIONS: readonly SideNavSection[] = [
  { segment: "", label: "Edit profile", icon: User },
  { segment: "program", label: "Program info", icon: GraduationCap },
  { segment: "interests", label: "Interests", icon: Sparkles },
  { segment: "notifications", label: "Email updates", icon: Mail },
  { segment: "account", label: "Account", icon: KeyRound },
];
