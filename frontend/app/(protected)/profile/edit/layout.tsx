import type { ReactNode } from "react";
import SettingsNav from "@/app/components/profile/edit/SettingsNav";
import Page from "@/app/components/ui/Page";

// Sign-in is already enforced by (protected)/layout.tsx, which also supplies
// the navbar and footer.
//
// A server component: it holds no state, and the menu is the only part that
// needs the pathname. On a phone there is no menu here: the list of sections is
// /profile/settings, and each section brings its own title row.

export default function ProfileEditLayout({ children }: { children: ReactNode }) {
  return (
    <Page className="page-width pb-10 lg:pt-7 lg:pb-20">
      <h1 className="font-display hidden text-[52px] leading-[1.05] font-black lg:block">
        Settings
      </h1>
      <div className="lg:mt-8 lg:flex lg:gap-12">
        <div className="hidden lg:block">
          <SettingsNav />
        </div>
        {/* min-w-0 so a long value inside a panel shrinks the column rather
            than stretching the flex row past the viewport. */}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </Page>
  );
}
