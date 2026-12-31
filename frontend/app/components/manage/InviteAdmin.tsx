"use client";

import { useState } from "react";
import Button from "@/app/components/ui/Button";
import { inputClasses } from "@/app/components/ui/FormField";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { parseApiError } from "@/app/lib/auth-errors";
import { inviteClubAdmin } from "@/app/lib/club-admin-requests";
import { isEmailShaped } from "@/app/lib/links";

/**
 * Invite by address, not from a list of people: whoever joins the team in
 * September often has no account in August. The invitation waits until somebody
 * signs up with it.
 */
export default function InviteAdmin({
  clubId,
  onInvited,
}: {
  clubId: string;
  onInvited: () => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim();
    setSentTo("");
    if (!isEmailShaped(address)) {
      setError("Enter an email address, like name@example.com.");
      return;
    }
    setSending(true);
    setError("");
    try {
      await inviteClubAdmin(clubId, address);
    } catch (err) {
      setError(parseApiError(err, "The invitation was not sent. Try again."));
      return;
    } finally {
      setSending(false);
    }
    setSentTo(address);
    setEmail("");
    await onInvited();
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-card bg-night-800 p-[18px] lg:p-7">
      <SectionTitle size="md">Invite someone</SectionTitle>
      <p id="invite-hint" className="mt-1.5 text-haze-200 lg:text-[17px]">
        They can edit the club page and its events.
      </p>
      <div className="mt-4 flex flex-col gap-2 lg:flex-row">
        <input
          type="email"
          aria-label="Email address"
          aria-describedby="invite-hint invite-result"
          aria-invalid={Boolean(error)}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          placeholder="name@example.com"
          className={`${inputClasses} min-h-[52px] lg:flex-1`}
        />
        <Button type="submit" tone="white" disabled={sending} className="min-h-[52px]!">
          {sending ? "Sending…" : "Send invitation"}
        </Button>
      </div>
      <div id="invite-result" aria-live="polite">
        {error && <p className="mt-2 text-neon-red">{error}</p>}
        {sentTo && (
          <p className="mt-2 text-haze-100 [overflow-wrap:anywhere]">
            Invitation sent to {sentTo}. They join once they accept.
          </p>
        )}
      </div>
    </form>
  );
}
