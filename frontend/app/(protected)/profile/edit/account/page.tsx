"use client";

import { useState } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { parseApiError } from "@/app/lib/auth-errors";
import CloseAccount from "@/app/components/profile/edit/CloseAccount";
import SettingsPanel from "@/app/components/profile/edit/SettingsPanel";
import FormField, { inputClasses } from "@/app/components/ui/FormField";
import Button from "@/app/components/ui/Button";

const sectionClasses = "mt-9 border-t border-night-500 pt-6";
const headingClasses = "font-display text-xl leading-tight font-bold";

/** Email, signing out, and the way out for good. */
export default function AccountPage() {
  const { user, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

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
    <SettingsPanel title="Account">
      {/* Read only, and saying so. No endpoint changes an address, and a Save
          that answered Changes saved would send the next code somewhere else
          than people think. */}
      <FormField
        label="Email address"
        htmlFor="email"
        hint="You can't change this here yet."
      >
        <input id="email" type="email" value={user.email} readOnly className={inputClasses} />
      </FormField>

      <section className={sectionClasses}>
        <h3 className={headingClasses}>Signing in</h3>
        <p className="mt-2 text-[17px] text-haze-200">
          CampusVibe has no passwords. You sign in with Google, or with a code we email you. On a
          shared computer, forget the device when you leave.
        </p>
        <div className="mt-5 flex flex-col gap-2 lg:flex-row">
          <Button tone="ghost" onClick={() => handleSignOut(false)} disabled={signingOut}>
            Sign out
          </Button>
          <Button tone="ghost" onClick={() => handleSignOut(true)} disabled={signingOut}>
            Sign out and forget this device
          </Button>
        </div>
        {signOutError && (
          <p role="alert" className="mt-3 font-semibold text-neon-red">
            {signOutError}
          </p>
        )}
      </section>

      <section className={sectionClasses}>
        <h3 className={headingClasses}>Close account</h3>
        <CloseAccount user={user} />
      </section>
    </SettingsPanel>
  );
}
