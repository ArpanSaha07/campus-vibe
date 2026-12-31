"use client";

import { use, useEffect, useState } from "react";
import { History } from "lucide-react";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import { describeActivity, groupByDay, lookOf } from "@/app/lib/club-activity";
import { listClubAuditLogs } from "@/app/lib/club-admin-requests";
import { formatEventClock } from "@/app/lib/event-zone";
import { LIT } from "@/app/lib/hues";
import type { ClubAuditLog } from "@/app/types";

/** How many entries a page asks for. Matches the server's own default. */
const PAGE_SIZE = 25;

/**
 * What happened to the club and who did it, for the whole team (§19): an admin
 * who cannot see a change cannot notice one they did not expect. Nobody can edit
 * it; the database refuses, not only this page (§22).
 */
export default function ClubActivityPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = use(params);
  const [entries, setEntries] = useState<ClubAuditLog[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // A page that comes back short is the last one.
  const [hasMore, setHasMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listClubAuditLogs(clubId, { limit: PAGE_SIZE })
      .then((page) => {
        if (cancelled) return;
        setEntries(page);
        setHasMore(page.length === PAGE_SIZE);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clubId]);

  async function showOlder() {
    if (!entries) return;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const page = await listClubAuditLogs(clubId, {
        before: entries[entries.length - 1].id,
        limit: PAGE_SIZE,
      });
      setEntries([...entries, ...page]);
      setHasMore(page.length === PAGE_SIZE);
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  if (failed) {
    return (
      <EmptyState
        title="The activity didn't load"
        body="The server didn't answer. Refresh to try again."
      />
    );
  }
  if (entries === null) {
    return (
      <p role="status" className="text-haze-200">
        Loading the activity…
      </p>
    );
  }
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-7 w-7" aria-hidden="true" />}
        title="Nothing has happened yet"
        body="Changes to the page, its events and the team show up here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {groupByDay(entries).map(({ day, entries: ofDay }) => (
        <section
          key={ofDay[0].id}
          className="lg:grid lg:grid-cols-[130px_minmax(0,1fr)] lg:gap-5 xl:grid-cols-[160px_minmax(0,1fr)]"
        >
          <h2 className="font-display text-lg leading-tight font-bold lg:pt-5">{day}</h2>
          <ul className="mt-2.5 divide-y divide-night-500 rounded-card bg-night-800 px-4 py-1.5 lg:mt-0 lg:px-[22px]">
            {ofDay.map((entry) => {
              const { Icon, hue } = lookOf(entry.action);
              return (
                <li key={entry.id} className="flex items-center gap-3.5 py-3">
                  <span
                    aria-hidden="true"
                    className={`flex h-10 w-10 flex-none items-center justify-center rounded-control text-night-900 ${LIT[hue]}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1 lg:flex lg:items-center lg:gap-4">
                    <p className="flex-1 leading-snug [overflow-wrap:anywhere] lg:text-[17px]">
                      {describeActivity(entry)}
                    </p>
                    <time
                      dateTime={entry.createdAt}
                      className="text-[15px] whitespace-nowrap text-haze-200 lg:text-base"
                    >
                      {formatEventClock(new Date(entry.createdAt))}
                    </time>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {moreFailed && (
        <p role="alert" className="text-neon-red">
          The older ones didn&apos;t load. Try again.
        </p>
      )}
      {hasMore && (
        <Button
          tone="ghost"
          onClick={showOlder}
          disabled={loadingMore}
          className="lg:ml-[150px] lg:self-start xl:ml-[180px]"
        >
          {loadingMore ? "Loading…" : "Show older"}
        </Button>
      )}
    </div>
  );
}
