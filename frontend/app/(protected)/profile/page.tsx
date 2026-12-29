"use client";

import { CalendarDays, Ticket, Users } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useProfile } from "@/app/lib/profile-context";
import ProfileAvatar from "@/app/components/profile/ProfileAvatar";
import ProfileAboutCard from "@/app/components/profile/ProfileAboutCard";
import ProfileLinkBlock from "@/app/components/profile/ProfileLinkBlock";
import ProfileSocialLinks from "@/app/components/profile/ProfileSocialLinks";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";
import Button from "@/app/components/ui/Button";

// Sign-in is already enforced by (protected)/layout.tsx, which also supplies
// the navbar and footer — this page renders the panel only. It moved here from
// app/profile/page.tsx, which sat outside the group and so drew a second,
// placeholder navbar of its own and redirected every visitor away.

export default function ProfilePage() {
  const { user } = useAuth();
  // Loaded by (protected)/profile/layout.tsx, so this page and the settings
  // sections behind it share one read. Null while that is in flight, which is
  // also what an account with nothing filled in renders as -- both show the
  // same empty states, so there is no flash of a wrong answer.
  const { profile } = useProfile();

  // Unreachable in practice — ProtectedRoute renders nothing until it has a
  // user. It is here because the context type still admits null, and a guard
  // is cheaper than asserting non-null on every line below.
  if (!user) return null;

  // Pinned to en-US rather than the host locale, for the reason recorded on
  // formatDayLabel: the word beside it is hardcoded English, and an unpinned
  // format produced a mixed-language line on a non-English machine (BUG-025).
  const joined = new Date(user.createdAt).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  return (
    <Page width="site">
      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        {/* Identity. Sticky on wide screens only: on a phone this is simply the
            first thing in the column, and pinning it there would eat the screen
            the content needs. */}
        <aside className="lg:w-80 lg:shrink-0">
          <div className="rounded-card bg-night-800 p-6 lg:sticky lg:top-6">
            <ProfileAvatar name={user.name} />

            {/* The <h1> — the person is what this page is about, so the page
                carries no separate title above it. */}
            <PageTitle className="mt-5 [&>h1]:text-2xl lg:[&>h1]:text-2xl">{user.name}</PageTitle>
            {/* break-all, not break-words: a long address has no spaces to
                break at and would otherwise push the card wider than its
                column. */}
            <p className="mt-1 break-all text-sm text-haze-200">{user.email}</p>

            <Button tone="ghost" href="/profile/edit" className="mt-5 w-full">
              Edit profile
            </Button>

            <p className="mt-5 flex items-center gap-2 border-t border-night-500 pt-5 text-sm text-haze-200">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
              Joined {joined}
            </p>

            {/* Below the joined date, and inside the identity card: these say
                where this person is, which is the same question the name and
                the address answer. */}
            <ProfileSocialLinks links={profile?.socialLinks} name={user.name} />
          </div>
        </aside>

        {/* min-w-0 so a long unbroken bio shrinks this column rather than
            stretching the flex row past the viewport. */}
        <div className="min-w-0 flex-1 space-y-3 lg:space-y-5">
          <ProfileAboutCard profile={profile} />

          <ProfileLinkBlock
            href="/my-clubs"
            title="My clubs"
            description="The clubs you follow, and what they have coming up."
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
          />
          <ProfileLinkBlock
            href="/my-events"
            title="My events"
            description="Everything you're going to, saved, or have already been to."
            icon={<Ticket className="h-5 w-5" aria-hidden="true" />}
          />
        </div>
      </div>
    </Page>
  );
}
