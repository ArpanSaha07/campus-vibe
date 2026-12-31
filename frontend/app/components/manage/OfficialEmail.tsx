"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import Button from "@/app/components/ui/Button";
import FormField, { inputClasses } from "@/app/components/ui/FormField";
import { useAuth } from "@/app/lib/auth-context";
import { parseApiError } from "@/app/lib/auth-errors";
import { setClubOfficialEmail } from "@/app/lib/club-admin-requests";
import { isAdmin } from "@/app/lib/user";
import type { ManagedClub } from "@/app/types";

/**
 * The club's official email, and for a platform admin the field that writes it.
 *
 * Read-only for everyone else on purpose: the address is how a club is
 * recovered, so whoever runs it now must not be able to point it at themselves.
 * The server enforces that; this only decides what to draw.
 *
 * Saving always leaves it unverified. Verified means somebody opened a link sent
 * to that inbox, which no admin typing an address can stand in for (ADR-006).
 */
export default function OfficialEmail({ club }: { club: ManagedClub }) {
  const { user } = useAuth();
  const platformAdmin = isAdmin(user);
  const [email, setEmail] = useState(club.officialEmail);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const updated = await setClubOfficialEmail(club.clubId, draft?.trim() || null);
      setEmail(updated.officialEmail);
      setDraft(null);
    } catch (err) {
      setError(parseApiError(err, "That didn't save. Check the address and try again."));
    } finally {
      setSaving(false);
    }
  }

  if (draft !== null) {
    return (
      <form onSubmit={save} noValidate className="rounded-card bg-night-800 p-[18px] lg:p-6">
        <FormField
          label="Official club email"
          htmlFor="official-email"
          error={error}
          hint="Leave it empty to clear it. The club has to confirm a new address from that inbox."
        >
          <input
            id="official-email"
            type="email"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={saving}
            aria-invalid={Boolean(error)}
            className={inputClasses}
          />
        </FormField>
        <div className="mt-4 flex gap-2">
          <Button type="submit" tone="white" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button
            tone="ghost"
            onClick={() => {
              setDraft(null);
              setError("");
            }}
            disabled={saving}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <section
      aria-label="Official club email"
      className="flex items-center gap-4 rounded-card bg-night-800 p-[18px] lg:p-6"
    >
      <Mail className="h-6 w-6 flex-none text-haze-200" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold [overflow-wrap:anywhere] lg:text-[17px]">
          {email ?? "No official email yet"}
        </p>
        <p className="mt-0.5 text-haze-200">
          Official club email. Only the CampusVibe team can change it.
        </p>
      </div>
      {platformAdmin && (
        <Button tone="ghost" onClick={() => setDraft(email ?? "")}>
          {email ? "Change" : "Set"}
        </Button>
      )}
    </section>
  );
}
