"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, MailOpen, Plus } from "lucide-react";
import ClubEventTabButton from "@/app/components/club/ClubEventTabButtons";
import DraftList from "@/app/components/manage/DraftList";
import ManagedClubCard from "@/app/components/manage/ManagedClubCard";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import { listMyEventDrafts } from "@/app/lib/event-drafts";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import type { EventDraft } from "@/app/types";

const LoadingClubs = () => (
  <Page width="site">
    <p className="text-haze-200">Loading your clubs…</p>
  </Page>
);

/**
 * Picks which club to manage, and lists the drafts of them all. With only one it goes straight there, unless an
 * invitation is waiting: this is the one screen on the way that says so.
 */
function ClubsYouManage() {
  const { ready, failed, clubs, pendingAnswers } = useManagedClubs();
  const router = useRouter();

  // In the address, so that Back from a draft returns to the drafts.
  const tab = useSearchParams().get("tab") === "drafts" ? "drafts" : "clubs";
  /** Null while loading, and `failed` on its own: the clubs may still have come. */
  const [drafts, setDrafts] = useState<EventDraft[] | null>(null);
  const [draftsFailed, setDraftsFailed] = useState(false);

  const onlyClub =
    ready && !failed && clubs.length === 1 && pendingAnswers === 0 ? clubs[0] : null;

  useEffect(() => {
    // replace, not push: this page is a junction, and Back should return to
    // wherever the person came from rather than bounce them through again.
    if (onlyClub) router.replace(`/manage/${onlyClub.clubId}`);
  }, [onlyClub, router]);

  const showsDrafts = ready && clubs.length > 0 && !onlyClub;
  useEffect(() => {
    if (!showsDrafts) return;
    let cancelled = false;
    listMyEventDrafts()
      .then((found) => {
        if (!cancelled) setDrafts(found);
      })
      .catch(() => {
        if (!cancelled) setDraftsFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [showsDrafts]);

  if (!ready || onlyClub) return <LoadingClubs />;

  const createEvent = (className: string) =>
    clubs.length > 0 && (
      <Button href="/create-event" className={className}>
        <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
        Create event
      </Button>
    );

  return (
    <Page width="site" className="pt-0! lg:pt-10!">
      <ScreenTitle backTo="/you" action={createEvent("max-lg:hidden")}>
        Clubs you manage
      </ScreenTitle>

      <div className="mt-2 flex flex-col gap-3 lg:mt-7">
        {pendingAnswers > 0 && (
          <Link
            href="/invitations"
            className="lit-yellow flex items-center gap-3 rounded-2xl px-4 py-3.5 text-night-900 lg:gap-[18px] lg:px-6 lg:py-[18px]"
          >
            <MailOpen className="h-6 w-6 flex-none" aria-hidden="true" />
            <span className="flex-1 text-[17px] leading-snug font-bold lg:text-xl">
              {pendingAnswers === 1
                ? "You have an invitation waiting"
                : `You have ${pendingAnswers} invitations waiting`}
            </span>
            <ArrowRight className="h-6 w-6 flex-none" aria-hidden="true" />
          </Link>
        )}

        {clubs.length > 0 && (
          <ClubEventTabButton
            value={tab}
            onChange={(next) =>
              window.history.replaceState(null, "", next === "drafts" ? "?tab=drafts" : "/manage")
            }
            label="Clubs or drafts"
            clubsCount={clubs.length}
            draftsCount={draftsFailed ? 0 : (drafts?.length ?? null)}
          />
        )}

        {failed ? (
          <EmptyState
            title="Your clubs didn't load"
            body="The server didn't answer. Refresh to try again."
          />
        ) : clubs.length === 0 ? (
          <EmptyState
            title="You don't manage a club yet"
            body="Start a page for your club and you run it. If it already has one, ask its owner to invite you."
            action={<Button href="/create-club">Start a club page</Button>}
          />
        ) : tab === "drafts" ? (
          <DraftList
            drafts={drafts}
            failed={draftsFailed}
            emptyBody="When you save an event as a draft, or the Instagram import isn't sure about one, it waits here, whichever of your clubs it is for."
            hrefOf={(draft) => `/manage/${draft.clubId}/events/drafts/${draft.id}/edit?from=all`}
            clubNameOf={(draft) => clubs.find(({ clubId }) => clubId === draft.clubId)?.clubName}
            onDeleted={(deleted) =>
              setDrafts((prev) => prev?.filter(({ id }) => id !== deleted) ?? null)
            }
          />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {clubs.map((club) => (
              <li key={club.clubId}>
                <ManagedClubCard club={club} />
              </li>
            ))}
          </ul>
        )}
        {createEvent("min-h-14! lg:hidden")}
      </div>
    </Page>
  );
}

/** Suspense because it reads the address: without it the production build fails. */
export default function ManageIndexPage() {
  return (
    <Suspense fallback={<LoadingClubs />}>
      <ClubsYouManage />
    </Suspense>
  );
}
