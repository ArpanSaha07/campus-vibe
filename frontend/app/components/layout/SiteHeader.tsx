"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Search, Sparkles, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import AccountMenu from "@/app/components/layout/AccountMenu";
import SearchBox from "@/app/components/layout/SearchBox";
import { PhoneResultsBar, UrlSearchBox } from "@/app/components/layout/ResultsSearch";
import { hidesPhoneHeader, isUnder } from "@/app/components/layout/routes";
import NotificationBell from "@/app/components/notifications/NotificationBell";
import Button from "@/app/components/ui/Button";
import { useAuth } from "@/app/lib/auth-context";
import { useAuthModal } from "@/app/lib/auth-modal-context";

const iconButton =
  "flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-xl text-white hover:bg-night-600";

const desktopSearch = "ml-6 hidden max-w-[360px] min-w-0 flex-1 lg:block";

/** A light that runs round the planner pill: dashes stacked into a bright head and a fading trail. */
const pillGlow = (
  <svg className="pill-glow" aria-hidden="true">
    {Array.from({ length: 24 }, (_, i) => {
      const start = 6 + i * 1.3;
      const length = 34 - i * 1.4;
      return (
        <rect key={i} pathLength={100} strokeDasharray={`0 ${start} ${length} ${100 - start - length}`} />
      );
    })}
  </svg>
);

/**
 * The top of every page. From lg up it carries search, the main links and the
 * account; on a phone only search, the heart and the bell, because the main
 * links are in the tab bar.
 */
export default function SiteHeader() {
  const pathname = usePathname() ?? "";
  const { isAuthenticated, loading } = useAuth();
  const { openAuth } = useAuthModal();
  const [searching, setSearching] = useState(false);

  useEffect(() => setSearching(false), [pathname]);

  const linkClasses = (href: string) =>
    `flex min-h-11 items-center text-base font-semibold hover:text-neon-yellow ${
      isUnder(pathname, href) ? "text-neon-yellow" : "text-white"
    }`;
  const onPlanner = isUnder(pathname, "/planner");

  return (
    <header
      className={`group/header relative z-40 w-full ${hidesPhoneHeader(pathname) ? "hidden lg:block" : ""}`}
    >
      <Suspense fallback={null}>
        <PhoneResultsBar />
      </Suspense>
      <div className="mx-auto flex h-16 max-lg:group-has-[[data-results-search]]/header:hidden max-w-[1440px] items-center pr-2 pl-4 lg:h-[88px] lg:gap-2 lg:px-12">
        <Link href="/" className="flex-none">
          <Image
            src="/campus-vibe-logo-lavender-pop.webp"
            alt="CampusVibe home"
            data-site-logo
            width={215}
            height={52}
            className="h-[38px] w-auto lg:h-[52px]"
            loading="eager"
          />
        </Link>

        <Suspense fallback={<SearchBox className={desktopSearch} />}>
          <UrlSearchBox className={desktopSearch} />
        </Suspense>

        <nav aria-label="Main" className="ml-auto hidden items-center gap-5 pl-4 lg:flex xl:gap-6">
          <Link
            href="/events"
            aria-current={pathname === "/events" ? "page" : undefined}
            className={linkClasses("/events")}
          >
            Events
          </Link>
          <Link
            href="/clubs"
            aria-current={pathname === "/clubs" ? "page" : undefined}
            className={linkClasses("/clubs")}
          >
            Clubs
          </Link>
          <Link
            href="/planner"
            aria-current={onPlanner ? "page" : undefined}
            className={`relative flex h-[46px] items-center gap-2 rounded-full border-2 border-neon-lavender px-5 text-base font-semibold whitespace-nowrap ${
              onPlanner ? "bg-neon-lavender text-night-900" : "text-white hover:bg-night-600"
            }`}
          >
            {!onPlanner && pillGlow}
            Plan with AI
            <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>
        </nav>

        <div className="ml-auto flex items-center lg:ml-1 lg:gap-2">
          <button
            type="button"
            onClick={() => setSearching(!searching)}
            aria-expanded={searching}
            aria-label={searching ? "Close search" : "Search"}
            className={`${iconButton} lg:hidden`}
          >
            {searching ? (
              <X className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Search className="h-6 w-6" aria-hidden="true" />
            )}
          </button>
          {isAuthenticated ? (
            <>
              <Link href="/my-events?tab=saved" aria-label="Saved events" className={iconButton}>
                <Heart className="h-6 w-6" aria-hidden="true" />
              </Link>
              <NotificationBell />
              <div className="hidden lg:block">
                <AccountMenu />
              </div>
            </>
          ) : (
            // There from the first paint. Only a browser that was signed in
            // last time waits for the session, so it is not flashed at them.
            <Button
              tone="white"
              size="sm"
              onClick={() => openAuth()}
              className={`mr-2 ml-1 lg:mr-0 lg:ml-3 ${loading ? "in-data-returning:invisible" : ""}`}
            >
              Sign in
            </Button>
          )}
        </div>
      </div>
      {searching && (
        <div className="px-4 pb-3 lg:hidden">
          <SearchBox autoFocus />
        </div>
      )}
    </header>
  );
}
