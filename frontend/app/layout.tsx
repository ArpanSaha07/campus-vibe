import type { Metadata } from "next";
import { Suspense } from "react";
import { Outfit, Unbounded } from "next/font/google";
import "@/app/globals.css";
import type { RootLayoutProps } from "@/app/types";
import { GoogleProvider } from "./components/auth-components/GoogleProvider";
import AuthModal from "./components/auth-components/AuthModal";
import AuthModalUrlTrigger from "./components/auth-components/AuthModalUrlTrigger";
import LogoIntro from "./components/layout/LogoIntro";
import { AuthProvider } from "./lib/auth-context";
import { linkPreview, SITE_URL } from "./lib/link-preview";
import { START_LOGO_INTRO } from "./lib/logo-intro";
import { RETURNING_KEY } from "./lib/returning";
import { AuthModalProvider } from "./lib/auth-modal-context";
import { FollowedClubsProvider } from "./lib/followed-clubs-context";
import { ManagedClubsProvider } from "./lib/managed-clubs-context";
import { MyEventsProvider } from "./lib/my-events-context";
import { NotificationsProvider } from "./lib/notifications-context";

// The only two faces on the site: Unbounded for names and headings, Outfit for the rest.
const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CampusVibe",
  description: "Never miss out on your favorite campus events again!",
  metadataBase: new URL(SITE_URL),
  openGraph: linkPreview(),
  twitter: { card: "summary_large_image" },
};

// Runs before the first paint, which no component can: marks a browser that was
// signed in last time, so the header can wait rather than flash Sign in.
const MARK_RETURNING = `try{if(localStorage.getItem("${RETURNING_KEY}"))document.documentElement.dataset.returning=""}catch{}`;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    // suppressHydrationWarning: the scripts below add attributes React did not render.
    <html
      lang="en"
      className={`${unbounded.variable} ${outfit.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="keywords" content="campus events, college events, university events, student events, event management, campus activities, student life, event discovery, event planning" />
        <script dangerouslySetInnerHTML={{ __html: MARK_RETURNING }} />
        <script dangerouslySetInnerHTML={{ __html: START_LOGO_INTRO }} />
      </head>

      <body className="flex min-h-screen flex-col antialiased">
        <LogoIntro />
        <GoogleProvider>
          <AuthProvider>
            {/* Mounted once here, so any trigger anywhere can raise the auth
                card without navigating away from the page it interrupted. */}
            <AuthModalProvider>
              {/* Inside AuthProvider because it only fetches once a user is
                  known, and inside AuthModalProvider because a Follow button
                  needs both: the follow state, and the modal to raise when
                  there is no one signed in to follow on behalf of. */}
              <FollowedClubsProvider>
                {/* Which clubs the signed-in user manages. Here rather than in
                    (protected) because the navbar renders on every route and
                    needs it to decide whether to show a Manage link at all. */}
                <ManagedClubsProvider>
                  {/* Hearts and spots, and the notifications worked out from them. */}
                  <MyEventsProvider>
                    <NotificationsProvider>{children}</NotificationsProvider>
                  </MyEventsProvider>
                  <AuthModal />
                  {/* Suspense because it reads useSearchParams: without a boundary
                      here, every prerendered route above it would fall back to
                      client-side rendering. It renders nothing, so the fallback
                      is nothing. */}
                  <Suspense fallback={null}>
                    <AuthModalUrlTrigger />
                  </Suspense>
                </ManagedClubsProvider>
              </FollowedClubsProvider>
            </AuthModalProvider>
          </AuthProvider>
        </GoogleProvider>
      </body>
    </html>
  );
}
