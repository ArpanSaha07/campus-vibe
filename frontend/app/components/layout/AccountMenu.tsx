"use client";

import { useState } from "react";
import AccountMenuItems from "@/app/components/layout/AccountMenuItems";
import { usePopover } from "@/app/hooks/usePopover";
import { useAuth } from "@/app/lib/auth-context";
import { initialsOf } from "@/app/lib/hues";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";

/** The avatar on desktop, and the panel of personal links behind it. */
export default function AccountMenu() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { pendingAnswers } = useManagedClubs();
  const ref = usePopover(open, () => setOpen(false));
  if (!user) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Your account"
        className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-neon-yellow text-[15px] font-bold text-night-900"
      >
        {initialsOf(user.name)}
        {pendingAnswers > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-night-900 bg-neon-pink"
          />
        )}
      </button>
      {open && (
        <section
          aria-label="Your account"
          className="absolute top-14 right-0 z-50 w-64 rounded-[18px] bg-night-800 p-2 pt-3 shadow-panel"
        >
          <AccountMenuItems onNavigate={() => setOpen(false)} />
        </section>
      )}
    </div>
  );
}
