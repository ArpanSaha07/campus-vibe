import type { ReactNode } from "react";
import ProfileEditSidebar from "@/app/components/profile/edit/ProfileEditSidebar";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";
import BackLink from "@/app/components/ui/BackLink";

// Sign-in is already enforced by (protected)/layout.tsx, which also supplies
// the navbar and footer.
//
// A server component: it holds no state, and the rail below is the only part
// that needs the pathname. Keeping the shell on the server means switching
// sections re-renders one panel rather than the page.

export default function ProfileEditLayout({ children }: { children: ReactNode }) {
  return (
    <Page width="site">
      <BackLink href="/profile">Back to your profile</BackLink>

      <PageTitle>Settings</PageTitle>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:gap-10">
        <ProfileEditSidebar />
        {/* min-w-0 so a long value inside a panel shrinks the column rather
            than stretching the flex row past the viewport. */}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </Page>
  );
}
