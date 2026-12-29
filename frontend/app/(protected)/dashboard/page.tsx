"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { listEvents } from "@/app/lib/event";
import { hasEnded } from "@/app/lib/event-time";
import type { EventInstance } from "@/app/types";
import EventGrid from "@/app/components/event/EventGrid";
import SectionTitle from "@/app/components/ui/SectionTitle";
import StatTile from "@/app/components/ui/StatTile";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";

export default function DashboardPage() {
  const { user } = useAuth();
  const [upcoming, setUpcoming] = useState<EventInstance[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    listEvents()
      .then((events) => {
        if (cancelled) return;
        const now = new Date();
        setUpcoming(
          events
            .filter((e) => !hasEnded(e, now))
            .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime())
            .slice(0, 8)
        );
      })
      .catch(() => {
        if (!cancelled) setUpcoming([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = user?.name?.split(" ")[0] ?? "there";

  return (
    <Page width="site">
      <PageTitle>Hey {firstName}, what are you going to this week?</PageTitle>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 mt-8 gap-3 lg:gap-5">
        <StatTile
          label="Upcoming events"
          value={upcoming === null ? "…" : upcoming.length}
          hint="On campus, soonest first"
        />
        <StatTile label="Saved events" value={0} hint="Bookmark events to see them here" />
        <StatTile label="Followed clubs" value={0} hint="Follow clubs to see them here" />
      </div>

      {/* Upcoming events */}
      <section className="mt-12 flex flex-col gap-5 lg:mt-16">
        <SectionTitle size="md" moreHref="/events" moreLabel="Explore all">Upcoming events</SectionTitle>
        {upcoming === null && (
          <p className="text-sm text-haze-200">Loading events…</p>
        )}
        {upcoming && upcoming.length === 0 && (
          <EmptyState
            title="Nothing on the calendar yet"
            body="When clubs publish events, the soonest ones show up here."
            action={<Button href="/events" tone="ghost">Browse events</Button>}
          />
        )}
        {upcoming && upcoming.length > 0 && (
          <EventGrid events={upcoming} />
        )}
      </section>

      {/* Saved events */}
      <section className="mt-12 flex flex-col gap-5 lg:mt-16">
        <SectionTitle size="md">Saved events</SectionTitle>
        <EmptyState
          title="No saved events"
          body="Tap the heart on any event to keep it here for later."
          action={<Button href="/events" tone="ghost">Find something to save</Button>}
        />
      </section>

      {/* Followed clubs */}
      <section className="mt-12 flex flex-col gap-5 lg:mt-16">
        <SectionTitle size="md">Followed clubs</SectionTitle>
        <EmptyState
          title="You're not following any clubs"
          body="Follow a club and you'll never miss what they host next."
          action={<Button href="/clubs" tone="ghost">Discover clubs</Button>}
        />
      </section>
    </Page>
  );
}
