"use client";

import { useEffect, useRef, useState } from "react";
import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import type { EventInstance } from "@/app/types";

const BATCH = 5;

/**
 * Phone only: the rest of the events, a few more each time the end comes near,
 * so the list goes on for as long as there are events.
 */
export default function MoreAsYouScroll({ events }: { events: EventInstance[] }) {
  const [count, setCount] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  const more = count < events.length;

  useEffect(() => {
    if (!more || !end.current) return;
    // Two screens early, so nobody sees the list wait. On a desktop the end is
    // not displayed, so it is never near. Made again after each batch, because
    // an end that stays near is reported once only.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setCount((now) => now + BATCH);
      },
      { rootMargin: "0px 0px 200% 0px" },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [count, more]);

  if (events.length === 0) return null;
  return (
    <div className="grid gap-3.5 lg:hidden">
      {events.slice(0, count).map((event) => (
        <EventPhotoCard key={event.eventId} event={event} className="min-h-[230px]" />
      ))}
      {more && <div ref={end} aria-hidden="true" className="h-px" />}
    </div>
  );
}
