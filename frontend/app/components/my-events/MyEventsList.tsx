import AddToCalendarLink from "@/app/components/event/AddToCalendarLink";
import EventRow from "@/app/components/event/EventRow";
import { InviteIconButton } from "@/app/components/event/InviteButton";
import SaveHeart from "@/app/components/event/SaveHeart";
import NextEventCard from "@/app/components/my-events/NextEventCard";
import Chip from "@/app/components/ui/Chip";
import { isOngoing } from "@/app/lib/event-time";
import { formatEventClock } from "@/app/lib/event-zone";
import { dayHeading, groupMyEventsByDay, myEventStatus } from "@/app/lib/my-events";
import type { MyEvent, MyEventsTab } from "@/app/types";

const iconButton = "h-11 w-11 rounded-control";

/** What you can do with an event depends on which tab it is in. */
function RowActions({ myEvent, tab }: { myEvent: MyEvent; tab: MyEventsTab }) {
  const { event } = myEvent;
  if (tab === "past") {
    // Not `Went`: a saved spot does not say who turned up.
    return <Chip>{myEventStatus(myEvent) === "going" ? "Had a spot" : "Saved"}</Chip>;
  }
  return (
    <>
      <AddToCalendarLink event={event} iconOnPhone className="max-lg:px-3 lg:px-5" />
      {tab === "saved" ? (
        <SaveHeart event={event} className={iconButton} />
      ) : (
        <InviteIconButton
          event={event}
          className={`${iconButton} bg-night-600 text-white hover:bg-night-500 max-lg:hidden`}
        />
      )}
    </>
  );
}

/** One tab's events under their days. Going opens with the next one as a banner. */
export default function MyEventsList({ events, tab }: { events: MyEvent[]; tab: MyEventsTab }) {
  const next = tab === "going" ? events[0] : undefined;
  const groups = groupMyEventsByDay(next ? events.slice(1) : events);

  return (
    <div className="flex flex-col gap-[26px] lg:gap-8">
      {next && <NextEventCard event={next.event} />}
      {groups.map((group) => {
        const heading = dayHeading(group.date);
        return (
          <section key={group.key} className="flex flex-col gap-2.5 lg:flex-row lg:gap-6">
            <h2 className="flex items-baseline gap-2.5 lg:w-[196px] lg:flex-none lg:flex-col lg:gap-1 lg:pt-1">
              <span className="font-display text-xl leading-tight font-bold lg:text-2xl">
                {heading.name}
              </span>
              <span className="text-base text-haze-200 lg:text-[17px]">{heading.date}</span>
            </h2>
            <div className="flex min-w-0 flex-1 flex-col gap-2 lg:gap-3">
              {group.events.map((myEvent) => (
                <EventRow
                  key={myEvent.event.eventId}
                  event={myEvent.event}
                  when={
                    isOngoing(myEvent.event)
                      ? "Happening now"
                      : formatEventClock(myEvent.event.dateTime)
                  }
                  dimmed={tab === "past"}
                  actions={<RowActions myEvent={myEvent} tab={tab} />}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
