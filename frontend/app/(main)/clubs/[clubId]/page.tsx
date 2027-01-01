import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import FollowButton from "@/app/components/club/FollowButton";
import ClubEventTabs from "@/app/components/club/ClubEventTabs";
import ClubSocialLinks from "@/app/components/club/ClubSocialLinks";
import ClubHero from "@/app/components/club-page/ClubHero";
import ClubPhotos from "@/app/components/club-page/ClubPhotos";
import MoreClubs from "@/app/components/club-page/MoreClubs";
import Chip from "@/app/components/ui/Chip";
import LinkedText from "@/app/components/ui/LinkedText";
import Page from "@/app/components/ui/Page";

import type { ClubPageProps, EventInstance } from "@/app/types";
import { getClubById } from "@/app/lib/club";
import { listEventsByClub } from "@/app/lib/event";
import { nextOfEach } from "@/app/lib/event-repeat";
import { hasEnded } from "@/app/lib/event-time";
import { linkPreview } from "@/app/lib/link-preview";
import { getInterests, labelFor } from "@/app/lib/taxonomy";

// A Server Component on purpose. The club is fetched before anything is sent,
// so a real club arrives in the first response instead of after a hydration
// round trip, and an unknown slug gets a genuine 404 rather than a 200 carrying
// an error message. Both were wrong while this was a client page: `club` began
// as null, so every valid club briefly rendered its own "not found" state.

export async function generateMetadata({ params }: ClubPageProps): Promise<Metadata> {
  const { clubId } = await params;
  const club = await getClubById(clubId).catch(() => null);
  if (!club) return { title: "Club not found · CampusVibe" };

  return {
    title: `${club.name} · CampusVibe`,
    description: club.description || `Events and updates from ${club.name}.`,
    openGraph: linkPreview(club.images[0] || club.logo),
  };
}

/**
 * Soonest first for what is coming, most recent first for what is done.
 *
 * The line between the two is `hasEnded` — the event's *end* against now, not
 * its start. An event that began an hour ago and runs until midnight has not
 * happened yet as far as someone reading this page is concerned, and filing it
 * under Past is the exact failure BUG-058 was about: a running event looked
 * over on the dashboards. `event-time.ts` is the one definition of that line,
 * and the backend's `?upcoming=true` keeps an event while `end_time > now()`,
 * so this agrees with the API rather than inventing a second rule.
 */
function splitByDate(events: EventInstance[]): {
  upcoming: EventInstance[];
  past: EventInstance[];
} {
  // One clock reading for the whole split, so an event cannot land in both
  // lists or in neither by being compared against two different `now`s.
  const now = new Date();

  return {
    upcoming: nextOfEach(
      events
        .filter((event) => !hasEnded(event, now))
        .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime()),
    ),
    past: events
      .filter((event) => hasEnded(event, now))
      .sort((a, b) => b.dateTime.getTime() - a.dateTime.getTime()),
  };
}

export default async function ClubPage({ params }: ClubPageProps) {
  const { clubId } = await params;
  const club = await getClubById(clubId);

  // Called in the page body rather than inside a Suspense boundary: the docs
  // note a streamed response can no longer change its status, so checking here
  // is what makes this an actual 404. notFound() returns `never`, so no
  // `return` is needed and `club` is a Club from this line on.
  if (!club) notFound();

  // The club's real events, filtered server-side by organizerId. Both tabs used
  // to render `popularEvents` — the same eight mock rows twice — while this
  // club's own events were already being fetched by `getTotalEventsForClub`,
  // counted, and thrown away.
  //
  // Deliberately not caught, unlike the interest names below: a club's events
  // are half of what this page is for, so a failure to load them is a genuine
  // failure that error.tsx should show, not an empty state that would tell the
  // reader this club runs nothing. The labels are cosmetic, so a failure there
  // costs the chips and nothing else.
  const [events, interests] = await Promise.all([
    listEventsByClub(club.clubId),
    getInterests().catch(() => []),
  ]);

  const { upcoming, past } = splitByDate(events);

  // Stored as slugs, and `board-games` is not something to show a human.
  const interestLabels = club.interests.map((slug) => labelFor(interests, slug));

  return (
    <Page>
      <div className="mx-auto w-full max-w-[1440px] pb-10 lg:px-12 lg:pb-24">
        <ClubHero club={club} interests={interestLabels} />

        {/* Each decides for itself whether it appears, so an empty one leaves no gap. */}
        <div className="flex flex-col gap-[18px] px-4 pt-3.5 lg:flex-row lg:items-start lg:justify-between lg:gap-12 lg:px-0 lg:pt-10">
          <FollowButton
            clubId={club.clubId}
            name={club.name}
            main
            className="h-12! w-full rounded-xl! text-[17px]! lg:hidden"
          />
          {interestLabels.length > 0 && (
            <div className="flex flex-wrap gap-1.5 lg:hidden">
              {interestLabels.map((label) => (
                <Chip key={label}>{label}</Chip>
              ))}
            </div>
          )}
          {club.description && (
            <p className="max-w-[820px] text-[17px] leading-normal break-words whitespace-pre-line text-haze-100 lg:text-[19px] lg:leading-relaxed">
              <LinkedText text={club.description} />
            </p>
          )}
          <div className="flex-none lg:ml-auto">
            <ClubSocialLinks links={club.socialLinks} name={club.name} />
          </div>
        </div>

        <div className="flex flex-col gap-10 pt-10 lg:gap-[72px] lg:pt-[72px]">
          <ClubEventTabs clubName={club.name} upcomingEvents={upcoming} pastEvents={past} />
          {/* The first photo is already across the top. */}
          <ClubPhotos photos={club.images.slice(1)} name={club.name} />
        </div>
        <Suspense fallback={null}>
          <MoreClubs club={club} />
        </Suspense>
      </div>
    </Page>
  );
}
