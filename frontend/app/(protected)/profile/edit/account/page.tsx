"use client";

import { useState } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { parseApiError } from "@/app/lib/auth-errors";
import { useEditableForm } from "@/app/hooks/useEditableForm";
import SaveChangesBar from "@/app/components/profile/edit/SaveChangesBar";
import FormField, { inputClasses } from "@/app/components/ui/FormField";
import Button from "@/app/components/ui/Button";
import SectionTitle from "@/app/components/ui/SectionTitle";

/**
 * Email, signing out, and the way out for good.
 *
 * Separated by rules rather than gathered under one Save, because only the first
 * is an edit. The others are actions, and closing an account has its own
 * confirmation.
 */
export default function AccountPage() {
  const { user, logout } = useAuth();

  const { draft, setField, dirty, commit } = useEditableForm({ email: user?.email ?? "" });
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [confirmingClose, setConfirmingClose] = useState(false);

  if (!user) return null;

  // On success ProtectedRoute takes over, so there is nothing to reset.
  async function handleSignOut(forget: boolean) {
    setSigningOut(true);
    setSignOutError("");
    try {
      await logout({ forget });
    } catch (err) {
      setSignOutError(
        parseApiError(err, "We could not sign you out. Check your connection and try again."),
      );
      setSigningOut(false);
    }
  }

  return (
    <div>
      <SectionTitle size="md">Account</SectionTitle>
      <p className="mt-1 text-haze-200">How you sign in, and how to leave.</p>

      <div className="mt-8">
        <FormField
          label="Email address"
          htmlFor="email"
          hint="You will have to confirm the new address before it takes effect."
        >
          <input
            id="email"
            type="email"
            value={draft.email}
            onChange={(event) => setField("email", event.target.value)}
            className={inputClasses}
          />
        </FormField>

        <SaveChangesBar
          dirty={dirty}
          onSave={async () => {
            commit();
          }}
        />
      </div>

      <section className="mt-10 border-t border-night-500 pt-8">
        <h3 className="font-display text-lg leading-tight font-bold">Signing in and out</h3>
        <p className="mt-1 max-w-lg text-sm text-haze-200">
          CampusVibe has no passwords. You sign in with Google, or with a code we email to{" "}
          {user.email}.
        </p>
        <p className="mt-3 max-w-lg text-sm text-haze-200">
          After you sign out, this browser can sign back in without a code. On a shared
          computer, forget the device instead.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button tone="ghost" onClick={() => handleSignOut(false)} disabled={signingOut}>
            Sign out
          </Button>
          <Button tone="ghost" onClick={() => handleSignOut(true)} disabled={signingOut}>
            Sign out and forget this device
          </Button>
        </div>
        {signOutError && (
          <p role="alert" className="mt-3 text-sm font-semibold text-neon-red">
            {signOutError}
          </p>
        )}
      </section>

      <section className="mt-10 border-t border-night-500 pt-8">
        <h3 className="font-display text-lg leading-tight font-bold">Close your account</h3>
        <p className="mt-1 max-w-lg text-sm text-haze-200">
          Your bookmarks, RSVPs and club follows go with it. If you run a club, hand it to
          someone else first — an owner cannot leave a club without one.
        </p>

        {/* Two steps rather than a browser confirm(): a native dialog cannot say
            what is about to be lost, and it looks identical to every other one. */}
        {confirmingClose ? (
          <div className="mt-4 rounded-card bg-night-800 p-5 ring-1 ring-neon-red ring-inset">
            <p className="font-semibold text-white">
              Close this account for good?
            </p>
            <p className="mt-1 text-sm text-haze-200">
              This cannot be undone, and {user.email} would have to start over.
            </p>
            {/* Disabled, and saying so. There is no endpoint that closes an
                account, and the nearest thing available -- signing out -- would
                leave someone believing their data was gone when every row of it
                is still there. A button that lies is worse than one that is
                off. */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button tone="danger" disabled>
                Yes, close my account
              </Button>
              <Button tone="ghost" onClick={() => setConfirmingClose(false)}>
                Keep it
              </Button>
            </div>
            <p className="mt-3 text-sm font-semibold text-haze-200">
              Closing an account isn&apos;t wired up yet. Email us and we will do it by
              hand in the meantime.
            </p>
          </div>
        ) : (
          <Button tone="ghost" className="mt-4" onClick={() => setConfirmingClose(true)}>
            Close account
          </Button>
        )}
      </section>
    </div>
  );
}
