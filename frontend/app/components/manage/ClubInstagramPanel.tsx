"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Check,
  Clock,
  Download,
  Instagram,
  Repeat,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import {
  getClubInstagram,
  importClubInstagramNow,
  toHandleInput,
  updateClubInstagram,
} from "@/app/lib/club-instagram";
import { parseApiError } from "@/app/lib/auth-errors";
import { formatEventClock, pastDay } from "@/app/lib/event-zone";
import { LIT, type Hue } from "@/app/lib/hues";
import type { ClubInstagram } from "@/app/types";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import { inputClasses } from "@/app/components/ui/FormField";
import SectionTitle from "@/app/components/ui/SectionTitle";
import Toast from "@/app/components/ui/Toast";
import Toggle from "@/app/components/ui/Toggle";

/** How often the page asks whether a started import has finished. */
const POLL_MS = 5000;

/** `Today at 8 AM`, or `Mon Jan 11 at 8 AM`. */
function whenOf(iso: string): string {
  const at = new Date(iso);
  return `${pastDay(at)} at ${formatEventClock(at)}`;
}

/**
 * The club's Instagram: the account, importing by itself, and importing now.
 *
 * The two under the account stay visible but off until one is saved, so a club
 * sees what connecting gets it.
 *
 * The handle is the same value as the Instagram field on Club page, stored once
 * in the club's contact links, so changing it in either place changes both.
 */
export default function ClubInstagramPanel({ clubId }: { clubId: string }) {
  const [state, setState] = useState<ClubInstagram | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"save" | "toggle" | "import" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const next = await getClubInstagram(clubId);
      setState(next);
      setLoadFailed(false);
      return next;
    } catch {
      setLoadFailed(true);
      return null;
    }
  }, [clubId]);

  useEffect(() => {
    void load().then((next) => setDraft(next?.handle ?? ""));
  }, [load]);

  // While this club's own run is going, ask every few seconds until it ends.
  // A scheduled run over other accounts never sets `running`.
  const running = state?.running ?? false;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(id);
  }, [running, load]);

  if (loadFailed && !state) {
    return (
      <EmptyState
        title="Your Instagram settings didn't load"
        body="The server didn't answer. Refresh to try again."
      />
    );
  }

  if (!state) {
    return (
      <p role="status" className="text-haze-200">
        Loading…
      </p>
    );
  }

  const connected = state.handle !== null;

  async function save(e: FormEvent) {
    e.preventDefault();
    const handle = toHandleInput(draft);
    if (!handle) {
      setError("Enter your club's Instagram handle, like yourclub.");
      return;
    }
    setBusy("save");
    setError("");
    try {
      const next = await updateClubInstagram(clubId, { handle });
      setState(next);
      setDraft(next.handle ?? "");
      // Saving never imports; say so, so nobody waits for events that are not coming.
      setNotice(`Connected @${next.handle}. Press Import now to bring in its events.`);
    } catch (err) {
      setError(parseApiError(err, "We couldn't save that account. Try again."));
    } finally {
      setBusy(null);
    }
  }

  async function setAutoImport(on: boolean) {
    if (!state?.handle) return;
    setBusy("toggle");
    setError("");
    try {
      setState(await updateClubInstagram(clubId, { handle: state.handle, autoImport: on }));
      setNotice(on ? "Importing automatically is on." : "Importing automatically is off.");
    } catch (err) {
      setError(parseApiError(err, "We couldn't change that. Try again."));
    } finally {
      setBusy(null);
    }
  }

  async function importNow() {
    setBusy("import");
    setError("");
    try {
      setState(await importClubInstagramNow(clubId));
      setNotice(`Importing @${state?.handle}. This page updates when it finishes.`);
    } catch (err) {
      setError(parseApiError(err, "We couldn't start an import. Try again."));
      void load();
    } finally {
      setBusy(null);
    }
  }

  const cooldownUntil = state.nextImportAllowedAt ? new Date(state.nextImportAllowedAt) : null;
  const importDisabled =
    !connected || !state.importAvailable || state.running || cooldownUntil !== null || busy !== null;

  return (
    <div className="flex flex-col gap-2.5">
      <p className="mb-2 max-w-[720px] text-haze-200 lg:text-lg">
        Post an event on Instagram and it shows up here too. We read your posts and stories and turn
        them into events. One without a time or a place waits in your drafts for you to finish.
      </p>

      <Panel title="Your account" Icon={Instagram} hue="pink">
        <form onSubmit={save} noValidate className="mt-3 flex max-w-[460px] gap-2">
          <input
            type="text"
            aria-label="Instagram handle"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="yourclub"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className={`${inputClasses} min-w-0 flex-1`}
          />
          <Button
            type="submit"
            tone="ghost"
            disabled={busy !== null || (connected && toHandleInput(draft) === state.handle)}
          >
            {busy === "save" ? "Saving…" : connected ? "Save" : "Connect"}
          </Button>
        </form>
      </Panel>

      <Panel
        title="Import automatically"
        Icon={Repeat}
        hue="yellow"
        off={!connected}
        end={
          <Toggle
            checked={state.autoImport}
            onChange={(on) => void setAutoImport(on)}
            label="Import automatically"
            disabled={!connected || busy !== null}
          />
        }
      >
        {connected ? "Checks your account twice a day." : "Connect an account first."}
      </Panel>

      <Panel
        title="Import now"
        Icon={Download}
        hue="cyan"
        off={!connected}
        wideEnd
        end={
          <Button tone="white" onClick={() => void importNow()} disabled={importDisabled}>
            {state.running || busy === "import" ? "Importing…" : "Import now"}
          </Button>
        }
      >
        {!connected
          ? "Connect an account first."
          : !state.importAvailable
            ? "Importing isn't switched on for CampusVibe yet."
            : cooldownUntil && !state.running
              ? `Imported not long ago. You can again after ${formatEventClock(cooldownUntil)}.`
              : "Just posted? Bring it in right away."}
      </Panel>

      {connected && (
        <section className="mt-4">
          <SectionTitle size="md">Last import</SectionTitle>
          <LastImport state={state} />
        </section>
      )}

      <Toast message={error || null} tone="error" onDismiss={() => setError("")} />
      <Toast message={!error && notice ? notice : null} tone="success" onDismiss={() => setNotice("")} />
    </div>
  );
}

function Panel({
  title,
  Icon,
  hue,
  off = false,
  end,
  wideEnd = false,
  children,
}: {
  title: string;
  Icon: LucideIcon;
  hue: Hue;
  /** Nothing to do here until an account is saved. */
  off?: boolean;
  /** The control at the end of the row. */
  end?: ReactNode;
  /** Gives that control a line of its own on a phone. */
  wideEnd?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={`flex gap-4 rounded-card bg-night-800 p-[18px] lg:gap-[22px] lg:p-7 ${
        wideEnd ? "flex-wrap lg:flex-nowrap lg:items-center" : ""
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-11 w-11 flex-none items-center justify-center rounded-control text-night-900 lg:h-[52px] lg:w-[52px] ${LIT[hue]} ${
          off ? "opacity-50" : ""
        }`}
      >
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1 max-[359px]:[&_h2]:text-base">
        <SectionTitle size="md">{title}</SectionTitle>
        <div className="mt-1.5 text-haze-200 lg:text-[17px]">{children}</div>
      </div>
      {end && (
        <div className={wideEnd ? "max-lg:w-full max-lg:[&>button]:w-full" : "flex-none"}>{end}</div>
      )}
    </section>
  );
}

/** How the club's latest import went, in one line. */
function LastImport({ state }: { state: ClubInstagram }) {
  const { running, lastRunStatus, lastRunPublished, lastRunDrafted, lastImportedAt, eventsFound } = state;
  const failed = !running && lastRunStatus === "FAILED";
  const count = (n: number) => `${n === 0 ? "No" : n} new ${n === 1 ? "event" : "events"} added.`;
  const waiting = lastRunDrafted
    ? ` ${lastRunDrafted} ${lastRunDrafted === 1 ? "waits" : "wait"} in your drafts.`
    : "";
  const line = running
    ? `Importing @${state.handle} now. This page updates when it finishes.`
    : failed
      ? "It didn't go through. Try again."
      : lastImportedAt === null
        ? "Nothing imported yet."
        : `${whenOf(lastImportedAt)}. ${
            lastRunPublished === null
              ? `${eventsFound} ${eventsFound === 1 ? "event" : "events"} found so far.`
              : count(lastRunPublished) + waiting
          }`;
  const Icon = failed ? TriangleAlert : running || lastImportedAt === null ? Clock : Check;
  return (
    <p
      role="status"
      className="mt-3 flex items-center gap-3.5 rounded-card bg-night-800 px-[18px] py-5 lg:px-7 lg:text-[17px]"
    >
      <Icon
        aria-hidden="true"
        strokeWidth={2.6}
        className={`h-5 w-5 flex-none ${failed ? "text-neon-red" : "text-neon-yellow"}`}
      />
      {line}
    </p>
  );
}
