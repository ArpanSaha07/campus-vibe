"use client";

import { useEffect, useRef, useState } from "react";
import { getNotificationPreferences, saveNotificationPreferences } from "@/app/lib/profile";
import SettingsPanel from "@/app/components/profile/edit/SettingsPanel";
import ToggleRow from "@/app/components/profile/edit/ToggleRow";
import FilterChip, { ChipRow } from "@/app/components/ui/FilterChip";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import type { NotificationPreferences, TeamUpdateFrequency } from "@/app/types";

/**
 * What CampusVibe is allowed to email you. Every switch can be turned off,
 * including the digest. There is deliberately no switch for sign-in codes: you
 * asked for each one, and a preference that could silence them would lock
 * people out of their own accounts.
 *
 * clubAnnouncements and productNews have no row, because nothing in the app can
 * write either email yet. Their stored values are sent back unchanged. Add the
 * row in the same change that adds the email.
 */
type Switch = Exclude<keyof NotificationPreferences, "teamUpdateFrequency">;

const ROWS: { key: Switch; title: string; description: string }[] = [
  {
    key: "eventReminders",
    title: "Event reminders",
    description: "The day before an event you said you are going to.",
  },
  {
    key: "registrationReminders",
    title: "Registration reminders",
    description: "About an hour before it opens, and a day before it closes, for events where you pressed Remind me.",
  },
  {
    key: "eventChanges",
    title: "Changes to your events",
    description: "When an event you saved or are going to gets a new time or place.",
  },
  {
    key: "newFollowerEvents",
    title: "New events from your clubs",
    description: "At most one email a day, when clubs you follow add events.",
  },
  {
    key: "weeklyDigest",
    title: "Weekly digest",
    description: "Every Sunday, up to eight events for the week ahead.",
  },
];

const FREQUENCIES: { value: TeamUpdateFrequency; label: string }[] = [
  { value: "BEFORE_EVENTS", label: "Only before events" },
  { value: "WEEKLY", label: "Every Monday too" },
  { value: "DAILY", label: "Every day too" },
];

export default function NotificationsPage() {
  // Loaded here rather than through ProfileProvider: preferences are not
  // profile content, and exactly one screen edits them.
  const { clubs } = useManagedClubs();
  const [shown, setShown] = useState<NotificationPreferences | null>(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");

  // The endpoint takes them all at once, so two quick presses must reach it in
  // order: each save waits for the one before, and sends the latest answer.
  const wanted = useRef<NotificationPreferences | null>(null);
  const stored = useRef<NotificationPreferences | null>(null);
  const saving = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getNotificationPreferences()
      .then((preferences) => {
        if (cancelled) return;
        stored.current = wanted.current = preferences;
        setShown(preferences);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function change(changed: Partial<NotificationPreferences>) {
    if (!wanted.current) return;
    wanted.current = { ...wanted.current, ...changed };
    setShown(wanted.current);
    setError("");
    if (saving.current) return;

    saving.current = true;
    try {
      while (wanted.current !== stored.current) {
        const sent: NotificationPreferences = wanted.current;
        await saveNotificationPreferences(sent);
        stored.current = sent;
      }
    } catch {
      // Back to what the server has, so a switch never shows what is not saved.
      wanted.current = stored.current;
      setShown(stored.current);
      setError("That didn't save. Check your connection and try again.");
    } finally {
      saving.current = false;
    }
  }

  return (
    <SettingsPanel
      title="Email updates"
      intro="Choose what lands in your inbox. Changes save as you make them. Sign-in codes always arrive when you ask for one."
    >
      {failed ? (
        <p className="font-semibold text-neon-red">
          Your preferences didn&apos;t load, so there is nothing safe to change here. Refresh to
          try again.
        </p>
      ) : !shown ? (
        <p className="text-haze-200">Loading your preferences…</p>
      ) : (
        <div className="divide-y divide-night-500">
          {ROWS.map(({ key, title, description }) => (
            <ToggleRow
              key={key}
              title={title}
              description={description}
              checked={shown[key]}
              onChange={(value) => change({ [key]: value })}
            />
          ))}
          {clubs.length > 0 && (
            <div className="pt-2.5">
              <ToggleRow
                title="Events you run"
                description="A day and two hours before each event of your clubs: how many are going and how many saved it."
                checked={shown.clubTeamUpdates}
                onChange={(clubTeamUpdates) => change({ clubTeamUpdates })}
              />
              {shown.clubTeamUpdates && (
                <div className="pb-[18px]">
                  <ChipRow label="How often">
                    {FREQUENCIES.map(({ value, label }) => (
                      <FilterChip
                        key={value}
                        selected={shown.teamUpdateFrequency === value}
                        onClick={() => change({ teamUpdateFrequency: value })}
                      >
                        {label}
                      </FilterChip>
                    ))}
                  </ChipRow>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 font-semibold text-neon-red">
          {error}
        </p>
      )}
    </SettingsPanel>
  );
}
