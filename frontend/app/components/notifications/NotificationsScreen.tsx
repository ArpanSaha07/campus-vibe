"use client";

import Link from "next/link";
import { Settings } from "lucide-react";
import MarkAllRead from "@/app/components/notifications/MarkAllRead";
import NotificationList from "@/app/components/notifications/NotificationList";
import { NOTIFICATION_SETTINGS } from "@/app/components/notifications/NotificationBell";
import BackButton from "@/app/components/night/BackButton";
import NightButton from "@/app/components/night/NightButton";
import NightMessage from "@/app/components/night/NightMessage";
import { useAuth } from "@/app/lib/auth-context";
import { useAuthModal } from "@/app/lib/auth-modal-context";

/** The whole notifications page. Everything on it is per person, so it is all client. */
export default function NotificationsScreen() {
  const { isAuthenticated, loading } = useAuth();
  const { openAuth } = useAuthModal();

  return (
    <>
      <header className="flex h-16 items-center gap-1 bg-night-900 px-1 lg:mx-auto lg:h-auto lg:max-w-2xl lg:px-0 lg:pt-8 lg:pb-4">
        <BackButton className="h-11 w-11 lg:hidden" />
        <h1 className="font-neon text-xl leading-tight font-bold lg:text-[34px]">Notifications</h1>
        <Link
          href={NOTIFICATION_SETTINGS}
          aria-label="Choose what you hear about"
          className="ml-auto flex h-11 w-11 items-center justify-center rounded-xl hover:bg-night-600"
        >
          <Settings className="h-[22px] w-[22px]" aria-hidden="true" />
        </Link>
      </header>
      <div className="flex-1 bg-night-800 p-1 lg:mx-auto lg:mb-16 lg:w-full lg:max-w-2xl lg:flex-none lg:rounded-[18px] lg:p-3">
        {isAuthenticated ? (
          <>
            <div className="flex justify-end">
              <MarkAllRead />
            </div>
            <NotificationList />
          </>
        ) : (
          !loading && (
            <NightMessage
              title="Sign in to see your notifications"
              body="Reminders for the events you save, and new events from the clubs you follow."
              action={
                <NightButton onClick={() => openAuth("Sign in to see your notifications")}>
                  Sign in
                </NightButton>
              }
            />
          )
        )}
      </div>
    </>
  );
}
