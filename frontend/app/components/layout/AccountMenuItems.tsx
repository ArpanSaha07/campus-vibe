"use client";

import Link from "next/link";
import { LogOut } from "lucide-react";
import { useAccountLinks, type AccountLink } from "@/app/components/layout/useAccountLinks";
import { useSignOut } from "@/app/components/layout/useSignOut";
import CountBadge from "@/app/components/ui/CountBadge";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { useAuth } from "@/app/lib/auth-context";

const rowClasses =
  "flex min-h-12 w-full cursor-pointer items-center gap-[13px] rounded-control px-3.5 text-left text-[17px] font-semibold text-white hover:bg-night-600";
const iconClasses = "h-[21px] w-[21px] flex-none text-haze-200";

/** The panel behind the avatar on desktop. A phone has the You page instead. */
export default function AccountMenuItems({ onNavigate }: { onNavigate: () => void }) {
  const { user } = useAuth();
  const { own, invitations, running, settings } = useAccountLinks();
  const { signOut, error } = useSignOut(onNavigate);

  const row = ({ label, href, icon: Icon, count }: AccountLink) => (
    <Link key={href} href={href} onClick={onNavigate} className={rowClasses}>
      <Icon className={iconClasses} aria-hidden="true" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <CountBadge count={count} />}
    </Link>
  );
  const line = <hr className="mx-3.5 my-2 border-night-500" />;

  return (
    <>
      <Link
        href="/profile"
        onClick={onNavigate}
        className="flex items-center gap-3.5 rounded-control p-2.5 hover:bg-night-600"
      >
        <InitialsTile
          name={user?.name ?? ""}
          hue="yellow"
          className="h-14 w-14 text-lg"
        />
        <span className="min-w-0">
          <span className="block truncate font-display text-lg leading-tight font-bold">
            {user?.name}
          </span>
          <span className="mt-0.5 block text-base font-semibold text-haze-100">View my profile</span>
        </span>
      </Link>
      {line}
      {[...own, ...invitations].map(row)}
      {line}
      {running.length > 0 && (
        <>
          {running.map(row)}
          {line}
        </>
      )}
      {row(settings)}
      <button type="button" onClick={signOut} className={rowClasses}>
        <LogOut className={iconClasses} aria-hidden="true" />
        Sign out
      </button>
      {error && (
        <p role="alert" className="px-3.5 pb-2 text-sm text-neon-red">
          {error}
        </p>
      )}
    </>
  );
}
