"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, Instagram } from "lucide-react";
import {
  getAdminInstagram,
  setInstagramAccountCount,
  startAdminInstagramImport,
} from "@/app/lib/admin-instagram";
import { parseApiError } from "@/app/lib/auth-errors";
import type { AdminInstagram } from "@/app/types";
import ImportRuns from "@/app/components/admin/ImportRuns";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { inputClasses } from "@/app/components/ui/FormField";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Toast from "@/app/components/ui/Toast";

/** How often the section asks whether a run has finished. */
const POLL_MS = 5000;

/**
 * How many accounts every import checks, importing now, and how the last ones
 * went.
 *
 * The number counts from the top of the ranked account list. Accounts a club
 * switched on itself are checked on top of it, and ones a club switched off are
 * skipped even inside it.
 */
export default function AdminInstagramImport({ onFinished }: { onFinished?: () => void }) {
  const [state, setState] = useState<AdminInstagram | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"save" | "import" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const next = await getAdminInstagram();
      setState(next);
      setLoadFailed(false);
      return next;
    } catch {
      setLoadFailed(true);
      return null;
    }
  }, []);

  useEffect(() => {
    void load().then((next) => {
      if (next) setDraft(String(next.accountCount));
    });
  }, [load]);

  const running = state?.running ?? false;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => {
      window.clearInterval(id);
      onFinished?.();
    };
  }, [running, load, onFinished]);

  async function save(e: FormEvent) {
    e.preventDefault();
    const n = Number(draft);
    if (!Number.isInteger(n) || n < 1 || (state && n > state.totalAccounts)) {
      setError(`Enter a whole number from 1 to ${state?.totalAccounts ?? "the list size"}.`);
      return;
    }
    setBusy("save");
    setError("");
    try {
      const next = await setInstagramAccountCount(n);
      setState(next);
      setDraft(String(next.accountCount));
      setNotice(`Every import checks ${next.accountCount} from the list now.`);
    } catch (err) {
      setError(parseApiError(err, "We couldn't save that number. Try again."));
    } finally {
      setBusy(null);
    }
  }

  async function importNow() {
    setBusy("import");
    setError("");
    try {
      setState(await startAdminInstagramImport());
      setNotice("Import started. Complete events go up by themselves. The rest wait as drafts.");
    } catch (err) {
      setError(parseApiError(err, "We couldn't start an import. Try again."));
      void load();
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="flex flex-col gap-3.5 lg:gap-5">
      <SectionTitle>Instagram import</SectionTitle>
      {state ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-4 rounded-card bg-night-800 p-4 lg:gap-[22px] lg:p-7">
            <span
              aria-hidden="true"
              className="lit-pink flex h-[52px] w-[52px] flex-none items-center justify-center rounded-control text-night-900"
            >
              <Instagram className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1 basis-[180px]">
              <h3 className="text-lg font-bold">
                {state.accountCount + state.clubOptIns} club accounts
              </h3>
              <p className="text-haze-200">
                {state.running
                  ? "Importing now. This updates when it finishes."
                  : state.importAvailable
                    ? "Checked every day at 9 AM and 9 PM."
                    : "Importing isn't set up on this server yet."}
                {state.clubOptIns > 0 &&
                  ` ${state.clubOptIns} of them ${state.clubOptIns === 1 ? "was" : "were"} switched on by the club.`}
              </p>
            </div>
            <Button
              tone="white"
              onClick={() => void importNow()}
              disabled={!state.importAvailable || state.running || busy !== null}
              className="max-lg:w-full"
            >
              <Download className="h-5 w-5" aria-hidden="true" />
              {state.running || busy === "import" ? "Importing…" : "Import now"}
            </Button>
            <form
              onSubmit={save}
              noValidate
              className="flex w-full flex-wrap items-end gap-2 border-t border-night-500 pt-4 lg:items-center lg:gap-4 lg:pt-5"
            >
              <label htmlFor="ig-account-count" className="min-w-0 flex-1 basis-[240px]">
                <span className="block font-semibold">How many to check from our list</span>
                <span className="block text-haze-200">
                  The list has {state.totalAccounts}, in order. More take longer and cost more.
                </span>
              </label>
              <span className="flex gap-2">
                <input
                  id="ig-account-count"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={state.totalAccounts}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className={`${inputClasses} w-28!`}
                />
                <Button
                  type="submit"
                  tone="ghost"
                  disabled={busy !== null || draft === String(state.accountCount)}
                >
                  {busy === "save" ? "Saving…" : "Save"}
                </Button>
              </span>
            </form>
          </div>
          {state.recentRuns.length > 0 && <ImportRuns runs={state.recentRuns} />}
        </div>
      ) : loadFailed ? (
        <EmptyState
          title="The import didn't load"
          body="The server didn't answer. Refresh to try again."
        />
      ) : (
        <p role="status" className="text-haze-200">
          Loading…
        </p>
      )}

      <Toast message={error || null} tone="error" onDismiss={() => setError("")} />
      <Toast message={!error && notice ? notice : null} tone="success" onDismiss={() => setNotice("")} />
    </section>
  );
}
