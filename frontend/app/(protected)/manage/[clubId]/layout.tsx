"use client";

import { use, useCallback, useEffect, useState, type ReactNode } from "react";
import { useSelectedLayoutSegments } from "next/navigation";
import { Eye, Plus } from "lucide-react";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import { ManageClubProvider } from "@/app/lib/manage-club-context";
import { getManagedClub } from "@/app/lib/club-admin-requests";
import { ApiError } from "@/app/lib/api";
import type { ManagedClub } from "@/app/types";
import InitialsTile from "@/app/components/ui/InitialsTile";
import ClubRoleBadge from "@/app/components/manage/ClubRoleBadge";
import { CLUB_SECTIONS } from "@/app/components/manage/club-sections";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import SideNav from "@/app/components/ui/SideNav";
import { titleSize } from "@/app/lib/event-text";

/**
 * The shell every club-management screen sits in: club identity, the caller's
 * role, and the menu of sections. A phone has no menu: the overview lists the
 * sections, and each of them has a title row that leads back to it.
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
  // Only for the way back: the clubs you run, a different question from the one above.
  const { clubs } = useManagedClubs();
  const segments = useSelectedLayoutSegments();
  const current = segments[0] ?? "";
  const editingEvent = segments.at(-1) === "edit";
  const [settingUp, setSettingUp] = useState(false);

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
        <p className="text-haze-200">Loading your club…</p>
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

  const { segment, label } = CLUB_SECTIONS.find((section) => section.segment === current)
    ?? CLUB_SECTIONS[0];

  const page = (
    <ManageClubProvider club={club} reload={reload} setSettingUp={setSettingUp}>
      {children}
    </ManageClubProvider>
  );

  // One long form, with a title and buttons of its own.
  if (editingEvent) return page;

  return (
    <Page width="site" className="pt-0! lg:pt-10!">
      <div className="lg:hidden">
        {segment ? (
          <ScreenTitle
            // A page under a section, such as one event, leads back to that section.
            backTo={`/manage/${clubId}${segments.length > 1 ? `/${segment}` : ""}`}
            action={
              <span className="flex items-center gap-2 text-sm font-semibold text-haze-200">
                <span className="max-w-[32vw] truncate max-[359px]:hidden">{club.clubName}</span>
                <InitialsTile
                  name={club.clubName}
                  image={club.logo}
                  className="h-[34px] w-[34px] text-[11px]"
                />
              </span>
            }
          >
            {label}
          </ScreenTitle>
        ) : (
          <ScreenTitle
            // The list of clubs sends someone with one club straight back here.
            backTo={clubs.length > 1 ? "/manage" : "/you"}
            action={<ClubRoleBadge role={club.role} />}
          >
            <span className="flex items-center gap-2.5">
              <InitialsTile
                name={club.clubName}
                image={club.logo}
                className="h-11 w-11 text-sm max-[359px]:hidden"
              />
              <span lang="en" className="min-w-0 text-lg leading-[1.1] hyphens-auto">
                {club.clubName}
              </span>
            </span>
          </ScreenTitle>
        )}
      </div>

      <header className="hidden items-center gap-6 lg:flex">
        <InitialsTile
          name={club.clubName}
          image={club.logo}
          className="h-[92px] w-[92px] rounded-card! text-[28px]"
        />
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
          <h1
            className={`font-display min-w-0 leading-[1.05] font-black break-words ${titleSize(
              club.clubName,
              "text-[32px] xl:text-[44px]",
              "text-[26px] xl:text-[34px]",
              "text-2xl",
            )}`}
          >
            {club.clubName}
          </h1>
          <ClubRoleBadge role={club.role} />
        </div>
        <div className="flex flex-none gap-2">
          <Button tone="ghost" href={`/clubs/${clubId}`} className="min-h-[50px]!">
            <Eye className="h-5 w-5" aria-hidden="true" />
            View club page
          </Button>
          <Button
            tone={settingUp && !segment ? "ghost" : "pink"}
            href={`/create-event?club=${clubId}`}
            className="min-h-[50px]!"
          >
            <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
            Create event
          </Button>
        </div>
      </header>

      <div className="mt-2 lg:mt-9 lg:flex lg:items-start lg:gap-10">
        <SideNav label="Club dashboard" base={`/manage/${clubId}`} sections={CLUB_SECTIONS} />
        <div className="min-w-0 flex-1">{page}</div>
      </div>
    </Page>
  );
}
