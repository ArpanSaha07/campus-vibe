"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { usePopover } from "@/app/hooks/usePopover";
import MarkAllRead from "@/app/components/notifications/MarkAllRead";
import NotificationList from "@/app/components/notifications/NotificationList";
import { nightButtonClasses } from "@/app/components/night/NightButton";
import { useNotifications } from "@/app/lib/notifications-context";

export const NOTIFICATION_SETTINGS = "/profile/edit/notifications";

/** The bell and its count. Opens a panel on desktop and a page on a phone. */
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { unreadCount } = useNotifications();
  const pathname = usePathname();
  const ref = usePopover(open, () => setOpen(false));

  useEffect(() => setOpen(false), [pathname]);

  const label = unreadCount > 0 ? `Notifications, ${unreadCount} new` : "Notifications";
  const classes = (display: string) =>
    `relative h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-xl text-white hover:bg-night-600 ${display}`;
  const face = (
    <>
      <Bell className="h-6 w-6" aria-hidden="true" />
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-px right-px h-5 min-w-5 rounded-full border-2 border-night-900 bg-neon-pink px-1 text-center text-xs leading-4 font-bold text-night-900"
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </>
  );

  return (
    <>
      <Link href="/notifications" aria-label={label} className={classes("flex lg:hidden")}>
        {face}
      </Link>
      <div ref={ref} className="relative hidden lg:block">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={label}
          className={classes(`flex ${open ? "bg-night-600" : ""}`)}
        >
          {face}
        </button>
        {open && (
          <section
            aria-label="Notifications"
            className="absolute top-14 -right-[52px] z-50 flex max-h-[calc(100vh-120px)] w-[420px] flex-col rounded-[18px] bg-night-800 px-2 pt-3 pb-2 shadow-panel"
          >
            <div className="flex min-h-11 items-center justify-between pl-3">
              <h2 className="font-neon text-xl leading-tight font-bold">Notifications</h2>
              <MarkAllRead />
            </div>
            <div className="min-h-0 overflow-y-auto">
              <NotificationList onOpen={() => setOpen(false)} />
            </div>
            <Link
              href={NOTIFICATION_SETTINGS}
              onClick={() => setOpen(false)}
              className={nightButtonClasses("ghost", "sm", "mx-1 mt-2 mb-1")}
            >
              <Settings className="h-[17px] w-[17px]" aria-hidden="true" />
              Choose what you hear about
            </Link>
          </section>
        )}
      </div>
    </>
  );
}
