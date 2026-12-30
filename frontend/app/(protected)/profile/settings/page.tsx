"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SETTINGS_BASE, SETTINGS_SECTIONS } from "@/app/components/profile/edit/settings-sections";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";

/**
 * The list of settings, for a phone. From lg up the same list is the menu
 * beside every section, so a page with nothing else on it goes straight to the
 * first one.
 */
export default function SettingsPage() {
  const router = useRouter();

  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) router.replace(SETTINGS_BASE);
  }, [router]);

  return (
    <Page className="page-width pb-10">
      <ScreenTitle backTo="/profile">Settings</ScreenTitle>
      <nav aria-label="Settings" className="mt-2 lg:hidden">
        <ul className="divide-y divide-night-500 overflow-hidden rounded-card bg-night-800">
          {SETTINGS_SECTIONS.map(({ segment, label, icon: Icon }) => (
            <li key={label}>
              <Link
                href={segment ? `${SETTINGS_BASE}/${segment}` : SETTINGS_BASE}
                className="flex min-h-[58px] items-center gap-3.5 px-4 text-[17px] font-semibold hover:bg-night-700"
              >
                <Icon className="h-[22px] w-[22px] flex-none text-haze-200" aria-hidden="true" />
                {label}
                <ChevronRight className="ml-auto h-5 w-5 text-haze-200" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Page>
  );
}
