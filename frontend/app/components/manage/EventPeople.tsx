import EmptyState from "@/app/components/ui/EmptyState";
import SectionTitle from "@/app/components/ui/SectionTitle";
import StatTile from "@/app/components/ui/StatTile";
import { hasEnded } from "@/app/lib/event-time";
import { signUpOf, spotsLeft } from "@/app/lib/event-text";
import type { EventInstance, EventParticipants } from "@/app/types";

const ELSEWHERE = {
  ticket: {
    label: "Say they have a ticket",
    hint: "Your ticket page has the exact number.",
    nobody: "People show here once they say they got their ticket.",
  },
  registration: {
    label: "Say they registered",
    hint: "Your registration page has the exact number.",
    nobody: "People show here once they say they registered.",
  },
};

/** How many are coming to one event, and their names. For the club's team. */
export default function EventPeople({
  event,
  people,
}: {
  event: EventInstance;
  people: EventParticipants;
}) {
  const past = hasEnded(event);
  const signUp = signUpOf(event);
  const words = signUp === "here" ? null : ELSEWHERE[signUp];
  const left = spotsLeft({ ...event, registered: people.going });

  return (
    <div className="flex flex-col gap-8">
      <div className={`grid gap-2 ${left === null ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3"}`}>
        <StatTile
          label={words?.label ?? (past ? "Went" : "Going")}
          value={people.going.toLocaleString("en-US")}
          hint={words?.hint}
        />
        <StatTile
          label="Saved it"
          value={people.saved.toLocaleString("en-US")}
          hint="Interested, but not signed up."
        />
        {left !== null && (
          <StatTile label="Spots left" value={left.toLocaleString("en-US")} hint={`Of ${event.capacity}`} />
        )}
      </div>

      <section aria-labelledby="names" className="flex flex-col gap-4">
        <SectionTitle
          id="names"
          size="md"
          subtitle="Names only. Someone who just saved the event is counted, not named."
        >
          {past ? "Who went" : "Who's going"}
        </SectionTitle>
        {people.names.length === 0 ? (
          <EmptyState
            title={past ? "Nobody signed up" : "Nobody yet"}
            body={words?.nobody ?? "People show here when they save their spot."}
          />
        ) : (
          <ul className="grid gap-x-6 rounded-card bg-night-800 px-5 py-2 sm:grid-cols-2 xl:grid-cols-3">
            {people.names.map((name, index) => (
              // Two people can share a name, and the list never reorders in place.
              <li key={index} className="flex min-h-12 items-center text-[17px] font-semibold break-words">
                <span className="min-w-0">{name}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
