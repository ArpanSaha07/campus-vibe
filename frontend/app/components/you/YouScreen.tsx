"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ChevronRight, Info, LogOut } from "lucide-react";
import { FOOTER_LINKS } from "@/app/components/layout/footer-links";
import { useAccountLinks, type AccountLink } from "@/app/components/layout/useAccountLinks";
import { useSignOut } from "@/app/components/layout/useSignOut";
import Button from "@/app/components/ui/Button";
import CountBadge from "@/app/components/ui/CountBadge";
import FloorTiles from "@/app/components/ui/FloorTiles";
import InitialsTile from "@/app/components/ui/InitialsTile";
import Page from "@/app/components/ui/Page";
import { useAuth } from "@/app/lib/auth-context";
import { useAuthModal } from "@/app/lib/auth-modal-context";
import { hueAt, LIT } from "@/app/lib/hues";

const rowClasses =
  "flex min-h-[58px] w-full cursor-pointer items-center gap-3.5 px-4 text-left text-[17px] font-semibold hover:bg-night-700";
const iconClasses = "h-[22px] w-[22px] flex-none text-haze-200";
const chevron = <ChevronRight className="h-5 w-5 flex-none text-haze-200" aria-hidden="true" />;

const ABOUT: AccountLink = { label: "About", href: "/about", icon: Info };

function Row({ label, href, icon: Icon, count }: AccountLink) {
  return (
    <Link href={href} className={rowClasses}>
      <Icon className={iconClasses} aria-hidden="true" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <CountBadge count={count} />}
      {chevron}
    </Link>
  );
}

const Group = ({ children }: { children: ReactNode }) => (
  <div className="divide-y divide-night-500 overflow-hidden rounded-2xl bg-night-800">{children}</div>
);

function SignedIn() {
  const { user } = useAuth();
  const { own, invitations, running, settings } = useAccountLinks();
  const { signOut, error } = useSignOut();
  const middle = [...invitations, ...running];

  return (
    <>
      <Link href="/profile" className="flex items-center gap-4">
        <InitialsTile
          name={user?.name ?? ""}
          hue="yellow"
          className="h-[76px] w-[76px] rounded-2xl text-2xl"
        />
        <div className="min-w-0 flex-1">
          <h1 className="line-clamp-2 font-display text-[25px] leading-[1.15] font-black break-words">
            {user?.name}
          </h1>
          <span className="mt-1 block text-base font-semibold text-haze-100">View my profile</span>
        </div>
        {chevron}
      </Link>

      <nav aria-label="Your account" className="mt-6 flex flex-col gap-3">
        <div className="mb-2 grid grid-cols-2 gap-1.5">
          {own.map(({ label, href, icon: Icon }, index) => (
            <Link
              key={href}
              href={href}
              className={`flex h-[104px] flex-col justify-between rounded-row p-3.5 text-night-900 ${LIT[hueAt(index + 1)]}`}
            >
              <Icon className="h-[26px] w-[26px]" aria-hidden="true" />
              <span className="font-display text-[17px] leading-tight font-bold">{label}</span>
            </Link>
          ))}
        </div>
        {middle.length > 0 && (
          <Group>
            {middle.map((link) => (
              <Row key={link.href} {...link} />
            ))}
          </Group>
        )}
        <Group>
          <Row {...settings} />
          <Row {...ABOUT} />
        </Group>
        <Group>
          <button type="button" onClick={signOut} className={rowClasses}>
            <LogOut className={iconClasses} aria-hidden="true" />
            Sign out
          </button>
        </Group>
      </nav>
      {error && (
        <p role="alert" className="mt-3 text-sm text-neon-red">
          {error}
        </p>
      )}
    </>
  );
}

function SignedOut() {
  const { openAuth } = useAuthModal();
  return (
    <>
      <div className="flex flex-col items-center gap-3 overflow-hidden rounded-card bg-night-800 pb-7 text-center">
        <div className="relative mb-2 h-28 w-full overflow-hidden">
          <FloorTiles />
        </div>
        <h1 className="px-5 font-display text-2xl leading-tight font-black">Make it yours</h1>
        <p className="max-w-sm px-5 text-[17px] text-haze-100">
          Save events, follow clubs and keep your plans in one place.
        </p>
        <Button size="lg" className="mt-2" onClick={() => openAuth()}>
          Sign in or sign up
        </Button>
      </div>
      <div className="mt-3">
        <Group>
          <Row {...ABOUT} />
        </Group>
      </div>
    </>
  );
}

/**
 * Everything personal, on a phone. A guest is asked to sign in, and still finds
 * the links a wide screen keeps in the footer.
 */
export default function YouScreen() {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) router.replace("/profile");
  }, [router]);

  return (
    <Page className="page-width pt-5 pb-7 lg:hidden">
      {loading ? (
        <p role="status" className="text-haze-200">
          Loading…
        </p>
      ) : isAuthenticated ? (
        <SignedIn />
      ) : (
        <SignedOut />
      )}
      <nav aria-label="About CampusVibe" className="mt-5 flex justify-center gap-6 text-base text-haze-100">
        {FOOTER_LINKS.filter(({ href }) => href !== ABOUT.href).map(({ label, href }) => (
          <Link key={href} href={href} className="flex min-h-11 items-center hover:text-white">
            {label}
          </Link>
        ))}
      </nav>
    </Page>
  );
}
