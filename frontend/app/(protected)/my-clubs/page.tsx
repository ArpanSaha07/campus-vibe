"use client";

import { useFollowedClubs } from "@/app/lib/followed-clubs-context";
import ClubGrid from "@/app/components/club/ClubGrid";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";
import BackLink from "@/app/components/ui/BackLink";

// Sign-in is already enforced by (protected)/layout.tsx, which also supplies
// the navbar and footer — this page renders the panel only.
//
// The list comes from FollowedClubsProvider rather than a fetch of its own.
// Both used to call GET /users/me/clubs, so opening this page made the same
// request twice; now the provider owns it and this page reads the result.

export default function MyClubsPage() {
  const { ready, clubs, failed } = useFollowedClubs();

  return (
    <Page width="site">
      <BackLink href="/">Back to home</BackLink>

      <PageTitle className="mt-3" intro="The clubs you follow. Open one to see what it has coming up.">
        Your clubs
      </PageTitle>

      <div className="mt-8">
        {!ready ? (
          <p className="text-sm text-haze-200">Loading your clubs…</p>
        ) : failed ? (
          <EmptyState
            title="Your clubs didn't load"
            body="Something went wrong on our end. Refresh to try again."
          />
        ) : clubs.length === 0 ? (
          <EmptyState
            title="You're not following any clubs yet"
            body="Follow a club and it will show up here, along with everything it puts on."
            action={<Button href="/clubs">Explore clubs</Button>}
          />
        ) : (
          <ClubGrid clubs={clubs} />
        )}
      </div>
    </Page>
  );
}
