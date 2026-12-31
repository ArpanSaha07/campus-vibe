"use client";

import { use, useCallback, useEffect, useState, type ReactNode } from "react";
import { useSelectedLayoutSegments } from "next/navigation";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import { ManageClubProvider } from "@/app/lib/manage-club-context";
import { getManagedClub } from "@/app/lib/club-admin-requests";
import { ApiError } from "@/app/lib/api";
import type { ManagedClub } from "@/app/types";
import InitialsTile from "@/app/components/ui/InitialsTile";
import ClubRoleBadge from "@/app/components/manage/ClubRoleBadge";
import ManageSidebar from "@/app/components/manage/ManageSidebar";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";
import BackLink from "@/app/components/ui/BackLink";

/**
 * The shell every club-management screen sits in: club identity, the caller's
 * role, and the section rail.
 *
 * The club is loaded from `GET /clubs/{id}/managed` rather than picked out of
 * the managed-clubs list. The list is built from assignments, and a platform
 * admin manages every club while holding an assignment in none — so the lookup
 * missed for the one account that can administer anything, and the dashboard
 * refused to open while `curl` against the same club succeeded. Asking the
 * server is also simply the more honest question: it answers "may you manage
 * this", which is what this screen needs, rather than "is it on your list".
 *
 * The check below decides what to *draw*. It is not the security boundary —
 * every endpoint these pages call re-derives authority from the database, so a
 * user who edits their way past this sees a dashboard whose every request 403s.
 */
export default function ManageClubLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ clubId: string }>;
}) {
  const { clubId } = use(params);
  // Only for the back-link: it is about the clubs you run, which is a different
  // question from the one above.
  const { clubs } = useManagedClubs();
  const editingEvent = useSelectedLayoutSegments().at(-1) === "edit";

  const [club, setClub] = useState<ManagedClub | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "denied" | "failed">("loading");

  const load = useCallback(async () => {
    setState("loading");
    try {
      setClub(await getManagedClub(clubId));
      setState("ready");
    } catch (error) {
      // 403 and 404 are the same answer on purpose — see the message below.
      // Anything else is the server being broken, which is worth saying
      // differently so a refresh is offered rather than a dead end.
      const status = error instanceof ApiError ? error.status : 0;
      setState(status === 403 || status === 404 ? "denied" : "failed");
    }
  }, [clubId]);

  useEffect(() => {
    void load();
  }, [load]);

  // A silent refresh for after an edit. Not `load`: that flips to the loading
  // screen, which unmounts the page that asked — the editor and its message.
  // A failure keeps the club already on screen rather than denying access.
  const reload = useCallback(async () => {
    try {
      setClub(await getManagedClub(clubId));
    } catch {
      // The save itself succeeded; a stale header is the whole cost.
    }
  }, [clubId]);

  if (state === "loading") {
    return (
      <Page width="site">
        <p className="text-sm text-haze-200">Loading your club…</p>
      </Page>
    );
  }

  if (state === "failed") {
    return (
      <Page width="site">
        <EmptyState
          title="We couldn't check your access"
          body="The server didn't answer, so we can't tell whether you manage this club. Refresh to try again."
        />
      </Page>
    );
  }

  // Covers both "this club does not exist" and "it does, but not for you". They
  // are deliberately the same message: telling an outsider that a club exists
  // but is closed to them is more than they need to know.
  if (state === "denied" || !club) {
    return (
      <Page width="site">
        <EmptyState
          title="You don't manage this club"
          body="Only a club's owner and its admins can open its dashboard. If you should be on the team, ask the club's owner to invite you."
          action={
            <Button href="/manage" tone="ghost">
              Back to your clubs
            </Button>
          }
        />
      </Page>
    );
  }

  if (editingEvent) {
    return (
      <ManageClubProvider club={club} reload={reload}>
        {children}
      </ManageClubProvider>
    );
  }

  return (
    <Page width="site">
      {/* Shown only to people who manage more than one club — for everyone else
          it would point at a picker holding a single card. A platform admin
          browsing a club they do not run gets it only if they run several of
          their own, which is the right answer: the picker lists theirs. */}
      {clubs.length > 1 && (
        <BackLink href="/manage">All your clubs</BackLink>
      )}

      <header className="mt-3 flex items-center gap-4 lg:gap-6">
        <InitialsTile name={club.clubName} image={club.logo} className="h-16 w-16 text-xl" />
        <div className="min-w-0">
          <PageTitle className="[&>h1]:text-xl lg:[&>h1]:text-3xl">{club.clubName}</PageTitle>
          <ClubRoleBadge role={club.role} className="mt-2" />
        </div>
      </header>

      <div className="mt-6 flex flex-col gap-6 lg:mt-10 lg:flex-row lg:gap-10">
        <ManageSidebar clubId={clubId} />
        <div className="min-w-0 flex-1">
          <ManageClubProvider club={club} reload={reload}>{children}</ManageClubProvider>
        </div>
      </div>
    </Page>
  );
}
