"use client";

import { SETTINGS_BASE, SETTINGS_SECTIONS } from "@/app/components/profile/edit/settings-sections";
import SideNav from "@/app/components/ui/SideNav";

/** A client component because the icons are functions, which a server one cannot pass down. */
export default function SettingsNav() {
  return <SideNav label="Settings" base={SETTINGS_BASE} sections={SETTINGS_SECTIONS} />;
}
