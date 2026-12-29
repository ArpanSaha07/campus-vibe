"use client";

import { Bell, GraduationCap, Heart, Settings, UserPen } from "lucide-react";
import SideNav from "@/app/components/ui/SideNav";

/**
 * The settings, as five sections rather than one long page: each saves on its
 * own, and one Save at the foot of everything would mean different things
 * depending on how far you had scrolled.
 */
const SECTIONS = [
  { segment: "", label: "Edit profile", icon: UserPen },
  { segment: "program", label: "Program info", icon: GraduationCap },
  { segment: "interests", label: "Interests", icon: Heart },
  { segment: "notifications", label: "Email updates", icon: Bell },
  // Last: the section you visit least, and the only one with irreversible
  // actions in it.
  { segment: "account", label: "Account", icon: Settings },
] as const;

export default function ProfileEditSidebar() {
  return <SideNav label="Profile settings" base="/profile/edit" sections={SECTIONS} />;
}
