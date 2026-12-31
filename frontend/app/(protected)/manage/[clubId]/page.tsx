"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Plus } from "lucide-react";
import DeleteClub from "@/app/components/admin/DeleteClub";
import { CLUB_SECTIONS } from "@/app/components/manage/club-sections";
import ClubSetup from "@/app/components/manage/ClubSetup";
import NextUpCard from "@/app/components/manage/NextUpCard";
import OfficialEmail from "@/app/components/manage/OfficialEmail";
import StatLink from "@/app/components/ui/StatLink";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import LinkList, { LinkRow } from "@/app/components/ui/LinkList";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { useEventCounts } from "@/app/hooks/useEventCounts";
import { parseSocialLinks } from "@/app/lib/adapters";
import { useAuth } from "@/app/lib/auth-context";
import { listClubAdmins } from "@/app/lib/club-admin-requests";
import { listEventsByClub } from "@/app/lib/event";
import { hasEnded } from "@/app/lib/event-time";
import { useManageClub } from "@/app/lib/manage-club-context";
import { getClubForEdit } from "@/app/lib/services/clubService";
import { isAdmin } from "@/app/lib/user";
import type { ApiClub, ClubAdmin, EventInstance } from "@/app/types";

interface Overview {
  events: EventInstance[];
  team: ClubAdmin[];
  page: ApiClub;
}

/**
 * How the club is doing: three counts and its next event. A club that has never
 * had an event gets its first steps instead, because it has nothing to count.
 */
export default function ClubOverviewPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = use(params);
  // From the layout, which resolved it for a platform admin too: they hold no
  // assignment here, so the club is in no managed-clubs list of theirs.
  const { club, setSettingUp } = useManageClub();
  const { user } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const counts = useEventCounts(clubId);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listEventsByClub(clubId), listClubAdmins(clubId), getClubForEdit(clubId)])
      .then(([events, team, page]) => {
        if (!cancelled) setData({ events, team, page });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clubId]);

  const isNew = data !== null && data.events.length === 0;
  useEffect(() => {
    setSettingUp(isNew);
    return () => setSettingUp(false);
  }, [isNew, setSettingUp]);

  const now = new Date();
  // Still attendable means not yet ended, so a running event counts (V35).
  const upcoming = (data?.events ?? [])
    .filter((event) => !hasEnded(event, now))
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
  const active = data?.team.filter(({ status }) => status === "ACTIVE").length ?? null;
  const base = `/manage/${clubId}`;

  return (
    <div className="flex flex-col gap-3">
      {isNew ? (
        <ClubSetup
          clubId={clubId}
          progress={{
            logo: Boolean(data.page.logo),
            description: Boolean(data.page.description?.trim()),
            event: false,
            instagram: Boolean(parseSocialLinks(data.page.socialLinks).instagram),
            // An invitation counts: asking is the step, not the answer.
            team: data.team.length > 1,
          }}
        />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-1.5 lg:gap-2">
            <StatLink value={club.followers} label="Followers" hue="yellow" href={`/clubs/${clubId}`} />
            <StatLink
              value={data && upcoming.length}
              label="Upcoming events"
              shortLabel="Upcoming"
              hue="pink"
              href={`${base}/events`}
            />
            <StatLink
              value={active}
              label="People on the team"
              shortLabel="On the team"
              hue="cyan"
              href={`${base}/admins`}
            />
          </div>

          {failed ? (
            <EmptyState
              title="Your events didn't load"
              body="The server didn't answer. Refresh to try again."
            />
          ) : data === null ? (
            <p role="status" className="py-4 text-haze-200">
              Loading events…
            </p>
          ) : upcoming.length > 0 ? (
            <NextUpCard event={upcoming[0]} counts={counts[upcoming[0].eventId]} />
          ) : (
            <EmptyState title="Nothing coming up" body="Your next event will show here." />
          )}
        </>
      )}

      <OfficialEmail club={club} />

      {!isNew && (
        <Button href={`/create-event?club=${clubId}`} className="min-h-[52px]! lg:hidden">
          <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
          Create event
        </Button>
      )}

      <nav aria-label="Club dashboard" className="mt-2 lg:hidden">
        <LinkList>
          {CLUB_SECTIONS.filter(({ segment }) => segment).map(({ segment, label, icon }) => (
            <LinkRow key={segment} label={label} href={`${base}/${segment}`} icon={icon} />
          ))}
          <LinkRow label="View club page" href={`/clubs/${clubId}`} icon={Eye} />
        </LinkList>
      </nav>

      {isAdmin(user) && (
        <section className="mt-7 flex flex-col gap-4 rounded-card p-5 ring-[1.5px] ring-night-500 ring-inset lg:flex-row lg:items-center lg:gap-6 lg:px-8 lg:py-6">
          <div className="flex-1">
            <SectionTitle size="md">Delete this club</SectionTitle>
            <p className="mt-1 text-haze-200">
              Only the CampusVibe team sees this. It removes the club and all its events for good.
            </p>
          </div>
          <DeleteClub
            clubId={clubId}
            name={club.clubName}
            followers={club.followers}
            onDeleted={() => router.replace("/admin")}
          />
        </section>
      )}
    </div>
  );
}
