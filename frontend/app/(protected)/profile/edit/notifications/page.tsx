"use client";

import { useEffect, useRef, useState } from "react";
import { getNotificationPreferences, saveNotificationPreferences } from "@/app/lib/profile";
import SettingsPanel from "@/app/components/profile/edit/SettingsPanel";
import ToggleRow from "@/app/components/profile/edit/ToggleRow";
import type { NotificationPreferences } from "@/app/types";

/**
 * What CampusVibe is allowed to email you. Every switch can be turned off,
 * including the digest. There is deliberately no switch for sign-in codes: you
 * asked for each one, and a preference that could silence them would lock
 * people out of their own accounts.
 */
const ROWS: { key: keyof NotificationPreferences; title: string; description: string }[] = [
  {
    key: "eventReminders",
    title: "Event reminders",
    description: "Before an event you said you are going to.",
  },
  {
    key: "clubAnnouncements",
    title: "Club announcements",
    description: "When a club you follow posts something.",
  },
  {
    key: "newFollowerEvents",
    title: "New events from your clubs",
    description: "When a club you follow puts a new event up.",
  },
  {
    key: "weeklyDigest",
    title: "Weekly digest",
    description: "One email a week with what is coming up on campus.",
  },
  {
    key: "productNews",
    title: "Product news",
    description: "A few words about new features, now and then.",
  },
];

export default function NotificationsPage() {
  // Loaded here rather than through ProfileProvider: preferences are not
  // profile content, and exactly one screen edits all five of them.
  const [shown, setShown] = useState<NotificationPreferences | null>(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");

  // The endpoint takes all five at once, so two quick presses must reach it in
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

  async function change(key: keyof NotificationPreferences, value: boolean) {
    if (!wanted.current) return;
    wanted.current = { ...wanted.current, [key]: value };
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
              onChange={(value) => change(key, value)}
            />
          ))}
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
