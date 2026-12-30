"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calendar, House, User, Users } from "lucide-react";
import { useState } from "react";
import AccountMenuItems from "@/app/components/layout/AccountMenuItems";
import { hidesTabBar, isUnder } from "@/app/components/layout/routes";
import Sheet from "@/app/components/ui/Sheet";
import DiscoBall from "@/app/components/ui/DiscoBall";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";

const tabClasses = (active: boolean) =>
  `relative flex h-14 w-16 cursor-pointer flex-col items-center justify-center gap-1 text-xs font-semibold ${
    active ? "text-white" : "text-haze-300"
  }`;

/** Pages reached from the You menu, so its tab is lit while you are on them. */
const YOU_PAGES = [
  "/my-events",
  "/my-clubs",
  "/profile",
  "/manage",
  "/invitations",
  "/admin",
  "/create-event",
  "/terms-of-service",
  "/privacy-policy",
];

/** The phone's main navigation, fixed to the bottom of every page but a few. */
export default function TabBar() {
  const pathname = usePathname() ?? "";
  const [youOpen, setYouOpen] = useState(false);
  const { pendingAnswers } = useManagedClubs();
  if (hidesTabBar(pathname)) return null;

  const onPlanner = isUnder(pathname, "/planner");
  const onYou = YOU_PAGES.some((page) => isUnder(pathname, page));
  const link = (href: string, label: string, Icon: typeof House, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined} className={tabClasses(active)}>
      <Icon className={`h-6 w-6 ${active ? "text-neon-yellow" : ""}`} aria-hidden="true" />
      {label}
    </Link>
  );

  return (
    <>
      {/* The bar floats, so the page needs its height back at the end. */}
      <div aria-hidden="true" className="h-[84px] flex-none bg-night-950 lg:hidden" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex h-[84px] items-center justify-around bg-night-950 px-1.5 lg:hidden"
      >
        {link("/", "Home", House, pathname === "/")}
        {link("/events", "Events", Calendar, isUnder(pathname, "/events"))}
        <Link
          href="/planner"
          aria-current={onPlanner ? "page" : undefined}
          className={`relative flex h-14 w-[76px] flex-col items-center justify-end pb-0.5 text-xs font-semibold ${
            onPlanner ? "text-neon-yellow" : "text-white"
          }`}
        >
          <span className="absolute -top-[34px] left-1 rounded-full border-[5px] border-night-950">
            <DiscoBall spinning className="h-[58px] w-[58px]" />
          </span>
          Plan
        </Link>
        {link("/clubs", "Clubs", Users, isUnder(pathname, "/clubs") || isUnder(pathname, "/create-club"))}
        <button
          type="button"
          onClick={() => setYouOpen(true)}
          aria-expanded={youOpen}
          className={tabClasses(onYou)}
        >
          <User className={`h-6 w-6 ${onYou ? "text-neon-yellow" : ""}`} aria-hidden="true" />
          You
          {pendingAnswers > 0 && (
            <span className="absolute top-1 right-3 h-3 w-3 rounded-full border-2 border-night-950 bg-neon-pink">
              <span className="sr-only">, invitations waiting</span>
            </span>
          )}
        </button>
      </nav>
      {youOpen && (
        <Sheet title="You" onClose={() => setYouOpen(false)}>
          <AccountMenuItems onNavigate={() => setYouOpen(false)} />
        </Sheet>
      )}
    </>
  );
}
