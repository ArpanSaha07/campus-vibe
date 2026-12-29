import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventActionsBar, EventActionsCard } from "@/app/components/event-page/EventActions";
import EventDetails from "@/app/components/event-page/EventDetails";
import EventFacts from "@/app/components/event-page/EventFacts";
import EventHero from "@/app/components/event-page/EventHero";
import EventLocation from "@/app/components/event-page/EventLocation";
import EventManageLink from "@/app/components/event-page/EventManageLink";
import EventTags from "@/app/components/event-page/EventTags";
import GoodToKnow from "@/app/components/event-page/GoodToKnow";
import MoreThatWeek from "@/app/components/event-page/MoreThatWeek";
import OrganizerCard from "@/app/components/event-page/OrganizerCard";
import NightButton from "@/app/components/night/NightButton";
import NightPage from "@/app/components/night/NightPage";
import { getClubById } from "@/app/lib/club";
import { getEvent } from "@/app/lib/event";
import { formatEventDateLong } from "@/app/lib/event-zone";
import { normaliseWebLink } from "@/app/lib/links";
import { getEventFormats, getInterests, labelFor } from "@/app/lib/taxonomy";
import type { EventPageProps } from "@/app/types";

// A Server Component: the event is resolved before anything is sent, so an
// unknown id gets a real 404 and a shared link has its content in the first
// response.

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { eventId } = await params;
  const event = await getEvent(eventId).catch(() => null);
  if (!event) return { title: "Event not found · CampusVibe" };

  return {
    title: `${event.title} · CampusVibe`,
    description: event.details || `${event.title}, ${formatEventDateLong(event.dateTime)}.`,
  };
}

export default async function EventPage({ params }: EventPageProps) {
  const { eventId } = await params;
  const event = await getEvent(eventId);

  // In the page body rather than inside a Suspense boundary, so the response is
  // not yet streaming and can still carry a 404 status.
  if (!event) notFound();

  // Each of these only adds a detail, a logo or a tag's label, so a failure
  // costs that detail and not the page.
  const [organizer, interests, formats] = await Promise.all([
    getClubById(event.organizer).catch(() => null),
    getInterests().catch(() => []),
    getEventFormats().catch(() => []),
  ]);

  // Format first: `Workshop` says what you would walk into, `Robotics` what it
  // is about.
  const tags = [
    ...event.formats.map((slug) => labelFor(formats, slug)),
    ...event.topics.map((slug) => labelFor(interests, slug)),
  ];

  // Set when the event was imported from Instagram.
  const instagramUrl = normaliseWebLink(event.sourceUrl);

  return (
    <NightPage>
      <div className="mx-auto w-full max-w-[1440px] pb-10 lg:px-12 lg:pb-24">
        <EventHero event={event} imported={instagramUrl !== null} />
        <EventFacts event={event} />

        <div className="grid items-start gap-9 px-4 pt-9 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-[72px] lg:px-0 lg:pt-16">
          <div className="flex min-w-0 flex-col gap-9 lg:gap-12">
            <div className="flex flex-col items-start gap-5">
              <EventDetails text={event.details} />
              <EventManageLink eventId={event.eventId} clubId={event.organizer} />
              {instagramUrl && (
                <NightButton tone="ghost" href={instagramUrl} external className="lg:hidden">
                  View on Instagram
                </NightButton>
              )}
            </div>
            <GoodToKnow notes={event.goodToKnow ?? []} />
            {event.location.address && <EventLocation location={event.location} />}
            <EventTags tags={tags} />
          </div>
          <div className="flex flex-col gap-5 lg:sticky lg:top-6">
            <EventActionsCard event={event} instagramUrl={instagramUrl} />
            <OrganizerCard
              clubId={event.organizer}
              name={event.organizerName}
              logo={organizer?.logo}
            />
          </div>
        </div>

        <Suspense fallback={null}>
          <MoreThatWeek event={event} />
        </Suspense>
      </div>
      <EventActionsBar event={event} />
    </NightPage>
  );
}
