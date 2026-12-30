import type { ReactNode } from "react";
import { SETTINGS_HOME } from "@/app/components/layout/useAccountLinks";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import SectionTitle from "@/app/components/ui/SectionTitle";

/**
 * One section of the settings: a panel beside the menu on desktop, a page of
 * its own on a phone. Its name is the page's h1 there, and an h2 under Settings
 * on desktop; only one of the two is ever shown.
 */
export default function SettingsPanel({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section className="lg:max-w-[860px] lg:rounded-card lg:bg-night-800 lg:p-9">
      <ScreenTitle phoneOnly backTo={SETTINGS_HOME}>
        {title}
      </ScreenTitle>
      <div className="hidden lg:block">
        <SectionTitle size="md">{title}</SectionTitle>
      </div>
      {intro && <p className="mt-2 text-[17px] text-haze-200 lg:mt-4">{intro}</p>}
      <div className="mt-3 lg:mt-6">{children}</div>
    </section>
  );
}
