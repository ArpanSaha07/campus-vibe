import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import FollowButton from "@/app/components/club/FollowButton";
import ClubEventTabs from "@/app/components/club/ClubEventTabs";
import ClubSocialLinks from "@/app/components/club/ClubSocialLinks";
import Chip from "@/app/components/ui/Chip";
import InitialsTile from "@/app/components/ui/InitialsTile";
import Page from "@/app/components/ui/Page";
import PageTitle from "@/app/components/ui/PageTitle";
import SectionTitle from "@/app/components/ui/SectionTitle";

import type { ClubPageProps, EventInstance } from "@/app/types";
import { getClubById } from "@/app/lib/club";
import { listEventsByClub } from "@/app/lib/event";
import { hasEnded } from "@/app/lib/event-time";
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
    upcoming: events
      .filter((event) => !hasEnded(event, now))
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime()),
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
    <Page width="site">
      <header className="flex flex-col gap-5 rounded-card bg-night-800 p-5 lg:p-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center lg:gap-7">
          <InitialsTile
            name={club.name}
            image={club.logo}
            className="h-20 w-20 text-2xl lg:h-28 lg:w-28 lg:text-4xl"
          />
          <PageTitle className="min-w-0 flex-1">{club.name}</PageTitle>
          <FollowButton
            clubId={club.clubId}
            name={club.name}
            className="self-start sm:self-center lg:min-w-[116px]"
          />
        </div>

        {/* Each decides for itself whether it appears, so an empty one leaves no gap. */}
        {club.description && (
          <p className="max-w-3xl text-[17px] text-haze-100">{club.description}</p>
        )}
        {interestLabels.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {interestLabels.map((label) => (
              <Chip key={label}>{label}</Chip>
            ))}
          </div>
        )}
        <ClubSocialLinks links={club.socialLinks} name={club.name} />
      </header>

      <ClubEventTabs clubName={club.name} upcomingEvents={upcoming} pastEvents={past} />

      {/* The club's own photos, last: the events answer the question a visitor
          arrived with. Already mapped to same-origin /media paths by toClub,
          never the raw S3 keys, which next/image throws on during render. */}
      {club.images.length > 0 && (
        <section className="mt-12 lg:mt-20">
          <SectionTitle>Photos</SectionTitle>
          {/* auto-fill, not auto-fit: with one photo, auto-fit stretched it
              across the whole row and cropped all but a band out of it. */}
          <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-3 lg:gap-5">
            {club.images.map((src, index) => (
              // 4:3 is what a phone shoots, so most photos fit it exactly. Two
              // photos can share a URL, so the index keeps the key unique.
              <div
                key={`${index}-${src}`}
                className="relative aspect-[4/3] overflow-hidden rounded-card bg-night-700"
              >
                <Image
                  src={src}
                  alt={`${club.name} photo ${index + 1}`}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 440px"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
