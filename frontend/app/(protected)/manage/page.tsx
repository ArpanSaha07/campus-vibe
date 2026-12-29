"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import InitialsTile from "@/app/components/ui/InitialsTile";
import ClubRoleBadge from "@/app/components/manage/ClubRoleBadge";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";

/**
 * Picks which club to manage.
 *
 * Managing several clubs is now ordinary — one person can run the robotics club
 * and help with the film society — so there has to be a choice somewhere. When
 * there is only one it goes straight through rather than showing a page with a
 * single card on it.
 *
 * That shortcut waits on the invitation list as well as the club list. Someone
 * who manages one club and has an invitation waiting would otherwise be thrown
 * past the only screen that mentions it, with no way back except the original
 * email.
 */
export default function ManageIndexPage() {
  const { ready, failed, clubs, invitations, pendingAnswers } = useManagedClubs();
  const router = useRouter();

  const onlyClub =
    ready && !failed && clubs.length === 1 && pendingAnswers === 0
      ? clubs[0]
      : null;

  useEffect(() => {
    // replace, not push: this page is a junction, and Back should return to
    // wherever the user came from rather than bouncing them through again.
    if (onlyClub) router.replace(`/manage/${onlyClub.clubId}`);
  }, [onlyClub, router]);

  if (!ready || onlyClub) {
    return (
      <Page width="site">
        <p className="text-sm text-haze-200">Loading your clubs…</p>
      </Page>
    );
  }

  const waiting = pendingAnswers;

  return (
    <Page width="site">
      <PageTitle>Clubs you manage</PageTitle>
      <p className="mt-2 max-w-xl text-haze-200">
        Pick a club to manage its page, its events and its team.
      </p>

      {waiting > 0 && (
        <Link
          href="/invitations"
          className="mt-6 flex items-center gap-4 rounded-card bg-night-800 p-5 ring-2 ring-neon-yellow transition-colors ring-inset hover:bg-night-700"
        >
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-control bg-neon-yellow text-night-900">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-white">
              {waiting === 1
                ? "You have something waiting"
                : `You have ${waiting} things waiting`}
            </span>
            <span className="block text-sm text-haze-200">
              {waiting === 1 && invitations.length === 1
                ? `${invitations[0].clubName} asked you to help run the club.`
                : "An invitation or a club being handed to you."}{" "}
              Review and answer.
            </span>
          </span>
        </Link>
      )}

      <div className="mt-8">
        {failed ? (
          <EmptyState
            title="We couldn't load your clubs"
            body="The server didn't answer. Refresh to try again."
          />
        ) : clubs.length === 0 ? (
          <EmptyState
            title="You don't manage a club yet"
            body="Run a club on campus? Ask to manage its page and the CampusVibe team will set you up as its owner. Already on a team? Ask your club's owner to invite you."
            action={<Button href="/clubs">Find your club</Button>}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {clubs.map((club) => (
              <li key={club.clubId}>
                <Link
                  href={`/manage/${club.clubId}`}
                  className="flex h-full items-center gap-4 rounded-card bg-night-800 p-5 transition-colors hover:bg-night-700"
                >
                  <InitialsTile name={club.clubName} image={club.logo} className="h-16 w-16 text-xl" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold text-white">
                      {club.clubName}
                    </p>
                    <p className="mt-0.5 text-sm text-haze-200">
                      {club.followers} {club.followers === 1 ? "follower" : "followers"}
                    </p>
                    <ClubRoleBadge role={club.role} className="mt-2" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Page>
  );
}
