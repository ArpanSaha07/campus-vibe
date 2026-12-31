"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import ClubEventTabButton, { type EventTab } from "@/app/components/club/ClubEventTabButtons";
import DraftRow from "@/app/components/manage/DraftRow";
import ManagedEventRow from "@/app/components/manage/ManagedEventRow";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import { useEventCounts } from "@/app/hooks/useEventCounts";
import { listEventsByClub } from "@/app/lib/event";
import { listEventDrafts } from "@/app/lib/event-drafts";
import { hasEnded } from "@/app/lib/event-time";
import type { EventDraft, EventInstance } from "@/app/types";

/**
 * The club's events, upcoming and past, each with who is going, Edit and Delete,
 * and the drafts only its team sees.
 */
export default function ClubEventsPage({
  params,
  searchParams,
}: {
  params: Promise<{ clubId: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { clubId } = use(params);
  const { tab: openTab } = use(searchParams);
  const [events, setEvents] = useState<EventInstance[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** Null while loading, and `failed` on its own: the events may still have come. */
  const [drafts, setDrafts] = useState<EventDraft[] | null>(null);
  const [draftsFailed, setDraftsFailed] = useState(false);
  const counts = useEventCounts(clubId);
  const [tab, setTab] = useState<EventTab>(openTab === "drafts" ? "drafts" : "upcoming");

  useEffect(() => {
    let cancelled = false;
    listEventsByClub(clubId)
      .then((clubEvents) => {
        if (!cancelled) setEvents(clubEvents);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    listEventDrafts(clubId)
      .then((clubDrafts) => {
        if (!cancelled) setDrafts(clubDrafts);
      })
      .catch(() => {
        if (!cancelled) setDraftsFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clubId]);

  const { upcoming, past } = useMemo(() => {
    const now = new Date();
    const all = events ?? [];
    // Split on the end, not the start: a running event is still upcoming here,
    // and moves to Past only once it is over (V35).
    return {
      upcoming: all
        .filter((event) => !hasEnded(event, now))
        .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime()),
      past: all
        .filter((event) => hasEnded(event, now))
        .sort((a, b) => b.dateTime.getTime() - a.dateTime.getTime()),
    };
  }, [events]);

  if (failed) {
    return (
      <EmptyState
        title="Events didn't load"
        body="The server didn't answer. Refresh to try again."
      />
    );
  }

  const shown = tab === "past" ? past : upcoming;

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <ClubEventTabButton
        value={tab}
        onChange={setTab}
        // null while the fetch is in flight, so the pill reads as pending
        // instead of claiming this club has none.
        upcomingCount={events === null ? null : upcoming.length}
        pastCount={events === null ? null : past.length}
        draftsCount={draftsFailed ? 0 : (drafts?.length ?? null)}
      />

      {tab === "drafts" ? (
        draftsFailed ? (
          <EmptyState
            title="Drafts didn't load"
            body="The server didn't answer. Refresh to try again."
          />
        ) : drafts === null ? (
          <p role="status" className="text-haze-200">
            Loading drafts…
          </p>
        ) : drafts.length === 0 ? (
          <EmptyState
            title="No drafts"
            body="Start an event and save it as a draft. Only your team sees it until you publish it."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {drafts.map((draft) => (
              <li key={draft.id}>
                <DraftRow
                  draft={draft}
                  onDeleted={() =>
                    setDrafts((prev) => prev?.filter(({ id }) => id !== draft.id) ?? null)
                  }
                />
              </li>
            ))}
          </ul>
        )
      ) : events === null ? (
        <p role="status" className="text-haze-200">
          Loading events…
        </p>
      ) : shown.length === 0 ? (
        <EmptyState
          title={tab === "upcoming" ? "Nothing coming up" : "No past events yet"}
          body={
            tab === "upcoming"
              ? "Put one up and your followers hear about it."
              : "Once an event is over, it moves here."
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((event) => (
            <li key={event.eventId}>
              <ManagedEventRow
                event={event}
                counts={counts[event.eventId]}
                past={tab === "past"}
                onDeleted={(following) =>
                  setEvents(
                    (prev) =>
                      prev?.filter(
                        (e) =>
                          e.eventId !== event.eventId &&
                          !(following && e.seriesId === event.seriesId && e.dateTime >= event.dateTime),
                      ) ?? null,
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}

      <p className="text-haze-200">
        We email you a day and two hours before each event.{" "}
        <Link
          href="/profile/edit/notifications"
          className="font-semibold text-neon-lavender underline underline-offset-4 hover:text-white"
        >
          Choose how often you hear from us
        </Link>
      </p>

      <Button href={`/create-event?club=${clubId}`} className="min-h-[52px]! lg:hidden">
        <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
        Create event
      </Button>
    </div>
  );
}
