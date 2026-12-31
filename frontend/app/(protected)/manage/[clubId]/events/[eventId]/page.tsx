"use client";

import { use, useEffect, useState } from "react";
import { Eye, Pencil } from "lucide-react";
import EventPeople from "@/app/components/manage/EventPeople";
import BackLink from "@/app/components/ui/BackLink";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import { toEventInstance } from "@/app/lib/adapters";
import { ApiError } from "@/app/lib/api";
import { getEventForEdit, getEventParticipants } from "@/app/lib/event";
import { eventPath } from "@/app/lib/event-path";
import { eventWhen, placeOf } from "@/app/lib/event-text";
import type { EventInstance, EventParticipants } from "@/app/types";

/**
 * Who is coming to one of this club's events. An event of another club reads as
 * not found, as on the edit page.
 */
export default function EventPeoplePage({
  params,
}: {
  params: Promise<{ clubId: string; eventId: string }>;
}) {
  const { clubId, eventId } = use(params);
  const [data, setData] = useState<{ event: EventInstance; people: EventParticipants } | null>(null);
  const [problem, setProblem] = useState<"missing" | "failed" | null>(null);

  useEffect(() => {
    let cancelled = false;
    getEventForEdit(eventId)
      .then(async (event) => {
        if (event === null || event.organizerId !== clubId) return null;
        return { event: toEventInstance(event), people: await getEventParticipants(eventId) };
      })
      .then((found) => {
        if (cancelled) return;
        if (found) setData(found);
        else setProblem("missing");
      })
      .catch((error) => {
        const gone = error instanceof ApiError && (error.status === 404 || error.status === 403);
        if (!cancelled) setProblem(gone ? "missing" : "failed");
      });
    return () => {
      cancelled = true;
    };
  }, [clubId, eventId]);

  return (
    <div className="flex flex-col gap-5">
      {/* A phone has the arrow in its title row. */}
      <div className="hidden lg:block">
        <BackLink href={`/manage/${clubId}/events`}>All events</BackLink>
      </div>
      {problem === "missing" ? (
        <EmptyState title="No such event" body="It may have been deleted, or it belongs to a different club." />
      ) : problem === "failed" ? (
        <EmptyState title="This event didn't load" body="The server didn't answer. Refresh to try again." />
      ) : data === null ? (
        <p role="status" className="text-haze-200">
          Loading the event…
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
            <div className="min-w-0">
              <p className="font-semibold text-neon-yellow">{eventWhen(data.event)}</p>
              <h2 className="font-display mt-1 text-2xl leading-tight font-black text-balance break-words lg:text-[34px]">
                {data.event.title}
              </h2>
              <p className="mt-1 text-haze-200">{placeOf(data.event).place}</p>
            </div>
            <div className="flex flex-none gap-2">
              <Button tone="ghost" href={eventPath(data.event)} className="max-lg:flex-1">
                <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                View
              </Button>
              <Button
                tone="ghost"
                href={`/manage/${clubId}/events/${eventId}/edit`}
                className="max-lg:flex-1"
              >
                <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
                Edit
              </Button>
            </div>
          </div>
          <EventPeople event={data.event} people={data.people} />
        </>
      )}
    </div>
  );
}
