import { apiFetch } from "@/app/lib/api";

/** What each kind in an unsubscribe link is called. Mirrors EmailKind.java. */
const LABELS: Record<string, string> = {
  "event-reminders": "event reminders",
  "club-events": "new events from your clubs",
  "weekly-digest": "the weekly digest",
  "event-changes": "changes to your events",
  "club-team-updates": "updates about events you run",
  "registration-reminders": "registration reminders",
};

/** The email a link is about, or null if the link is not one of ours or was cut short. */
export function unsubscribeLabel(token: string | undefined): string | null {
  const parts = token?.split(".") ?? [];
  return parts.length === 3 && Object.hasOwn(LABELS, parts[0]) ? LABELS[parts[0]] : null;
}

/** Works signed out: the signed token is the credential. */
export async function unsubscribe(token: string): Promise<void> {
  await apiFetch<void>(`/api/v1/email/unsubscribe?token=${encodeURIComponent(token)}`, {
    method: "POST",
  });
}
