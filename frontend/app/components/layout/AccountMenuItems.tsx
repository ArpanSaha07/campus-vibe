"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { useAuthModal } from "@/app/lib/auth-modal-context";
import { nightButtonClasses } from "@/app/components/night/NightButton";
import { FOOTER_LINKS } from "@/app/components/layout/footer-links";
import { useAccountLinks } from "@/app/components/layout/useAccountLinks";

const itemClasses =
  "flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-left text-[17px] font-semibold text-white hover:bg-night-600";

/**
 * The account menu's contents: the desktop avatar opens them in a panel, the
 * phone's You tab in a sheet. Signed out, the sheet offers signing in.
 */
export default function AccountMenuItems({ onNavigate }: { onNavigate: () => void }) {
  const { user, isAuthenticated, logout } = useAuth();
  const { openAuth } = useAuthModal();
  const links = useAccountLinks();
  const [error, setError] = useState("");

  // Forgetting the device is on /profile/edit/account.
  async function signOut() {
    setError("");
    try {
      await logout();
    } catch {
      setError("We could not sign you out. Check your connection and try again.");
      return;
    }
    onNavigate();
  }

  return (
    <div className="flex flex-col gap-1">
      {isAuthenticated ? (
        <>
          <p className="truncate px-3 pb-1 text-[15px] text-haze-200">{user?.name}</p>
          {links.map((link) => (
            <Link key={link.href} href={link.href} onClick={onNavigate} className={itemClasses}>
              {link.label}
              {link.count !== undefined && (
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-neon-pink px-1.5 text-[13px] font-bold text-night-900">
                  {link.count}
                </span>
              )}
            </Link>
          ))}
          <button type="button" onClick={signOut} className={itemClasses}>
            Sign out
          </button>
          {error && (
            <p role="alert" className="px-3 text-[15px] text-neon-red">
              {error}
            </p>
          )}
        </>
      ) : (
        <button
          type="button"
          onClick={() => {
            onNavigate();
            openAuth();
          }}
          className={nightButtonClasses("pink", "lg")}
        >
          Sign in or sign up
        </button>
      )}

      {/* The footer is desktop only, so on a phone these live here. */}
      <nav
        aria-label="About CampusVibe"
        className="mt-2 flex gap-5 border-t border-night-500 px-3 pt-2 text-[15px] text-haze-200 lg:hidden"
      >
        {FOOTER_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            className="flex min-h-11 items-center hover:text-white"
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
