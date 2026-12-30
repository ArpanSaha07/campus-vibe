"use client";

import type { ReactNode } from "react";
import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import EventRow from "@/app/components/event/EventRow";
import SaveHeart from "@/app/components/event/SaveHeart";
import ProfileClubs from "@/app/components/profile/ProfileClubs";
import ProfileHeader from "@/app/components/profile/ProfileHeader";
import VibeTiles from "@/app/components/profile/VibeTiles";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { useInterestCatalogue } from "@/app/hooks/useInterestCatalogue";
import { useAuth } from "@/app/lib/auth-context";
import { eventWhen } from "@/app/lib/event-text";
import { useFollowedClubs } from "@/app/lib/followed-clubs-context";
import { campusToday, selectMyEvents } from "@/app/lib/my-events";
import { useMyEvents } from "@/app/lib/my-events-context";
import { useProfile } from "@/app/lib/profile-context";
import { labelFor } from "@/app/lib/taxonomy";

// Sign-in is already enforced by (protected)/layout.tsx, which also supplies
// the navbar and footer — this page renders the panel only.

const EVENTS_SHOWN = 3;
const CLUBS_SHOWN = 10;

function Section({
  title,
  moreHref,
  moreLabel,
  children,
}: {
  title: string;
  moreHref: string;
  moreLabel: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-9 flex flex-col gap-3.5 lg:mt-14 lg:gap-4">
      <SectionTitle moreHref={moreHref} moreLabel={moreLabel}>
        {title}
      </SectionTitle>
      {children}
    </section>
  );
}

/** A section with nothing in it: one line, and the way to fill it. */
function Prompt({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-card bg-night-800 p-5 lg:flex-row lg:items-center lg:justify-between lg:p-6">
      <p className="text-[17px] text-haze-100">{text}</p>
      <Button href={href} tone="ghost" className="flex-none">
        {label}
      </Button>
    </div>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();
  // Loaded by (protected)/profile/layout.tsx, so this page and the settings
  // behind it share one read.
  const { profile, failed } = useProfile();
  const { interests: catalogue, failed: catalogueFailed } = useInterestCatalogue();
  const { ready: eventsReady, events } = useMyEvents();
  const { ready: clubsReady, clubs, failed: clubsFailed } = useFollowedClubs();

  // Unreachable in practice — ProtectedRoute renders nothing until it has a
  // user — but the context type still admits null.
  if (!user) return null;

  // Held back until the names arrive, or `board-games` would flash by first.
  const interests =
    profile?.showInterests && (catalogue || catalogueFailed)
      ? profile.interests.map((slug) => labelFor(catalogue ?? [], slug))
      : [];
  const going = selectMyEvents(events, "going", campusToday())
    .slice(0, EVENTS_SHOWN)
    .map(({ event }) => event);

  return (
    <Page className="page-width pb-10 lg:pt-9 lg:pb-20">
      <ProfileHeader user={user} profile={profile} interests={interests} />
      {failed && (
        <p role="alert" className="mt-5 font-semibold text-neon-red">
          Your profile didn&apos;t load. Refresh to try again.
        </p>
      )}

      {/* Hidden along with the header's interests by the switch in Edit profile. */}
      {profile?.showInterests && (
        <Section title="My vibe" moreHref="/profile/edit/interests" moreLabel="Edit interests">
          {profile.interests.length > 0 ? (
            <VibeTiles labels={interests} />
          ) : (
            <Prompt
              text="Pick what you are into and we'll suggest events and clubs to match."
              href="/profile/edit/interests"
              label="Pick interests"
            />
          )}
        </Section>
      )}

      {eventsReady && (
        <Section title="Going to" moreHref="/my-events" moreLabel="My events">
          {going.length > 0 ? (
            <>
              <div className="flex flex-col gap-1.5 lg:hidden">
                {going.map((event) => (
                  <EventRow
                    key={event.eventId}
                    event={event}
                    when={eventWhen(event)}
                    actions={<SaveHeart event={event} className="h-11 w-11 rounded-control" />}
                  />
                ))}
              </div>
              <div className="hidden grid-cols-3 gap-2 lg:grid">
                {going.map((event) => (
                  <EventPhotoCard key={event.eventId} event={event} className="h-80" />
                ))}
              </div>
            </>
          ) : (
            <Prompt text="No plans yet." href="/events" label="See what's on" />
          )}
        </Section>
      )}

      {clubsReady && !clubsFailed && (
        <Section title="Clubs" moreHref="/my-clubs" moreLabel="My clubs">
          {clubs.length > 0 ? (
            <ProfileClubs clubs={clubs.slice(0, CLUBS_SHOWN)} />
          ) : (
            <Prompt text="You don't follow any clubs yet." href="/clubs" label="Find clubs" />
          )}
        </Section>
      )}
    </Page>
  );
}
